import test from 'node:test';
import assert from 'node:assert/strict';
import { applySecureShared,newSecureShared,projectSecureShared,type SecureShared,type SharedCommand } from '../src/online/secure/shared';
import { applySecureLegacy,startSecureLegacy,projectSecureLegacy,projectLegacyPrivate } from '../src/online/secure/legacy';
import type { OnlineParticipant } from '../src/online/types';
import type { GameId } from '../src/games/types';
const people:OnlineParticipant[] = ['Ana','Bia','Caio','Duda'].map((name,i)=>({uid:'u'+i,name,status:'online',isHost:i===0,joinedAt:i,lastSeenAt:1000}));
function send(state:SecureShared,uid:string,command:SharedCommand,players=people) {return applySecureShared(state,command,uid,'u0',players,state.match,1000);}
function open(game:GameId,config:unknown,start='START') {
  let state=send(newSecureShared(game),'u0',{type:'start',config});
  return send(state,'u0',{type:'action',action:{type:start}});
}
function vote(state:SecureShared,uid:string,value:unknown) {return send(state,uid,{type:'submit',key:state.ballot!.view.key,value});}
test('secret simultaneous votes: only submission status is public, duplicate/self and early close guarded, automatic tally',()=>{
  let state=open('mais-provavel',{mode:'secret',rounds:5,categories:['dia-a-dia']},'START_VOTING');
  const original=state; const key=state.ballot!.view.key;
  assert.throws(()=>send(state,'u1',{type:'close',key}),/anfitrião/);
  assert.throws(()=>vote(state,'u0','u0'),/inválida/);
  state=vote(state,'u0','u1');
  assert.equal(projectSecureShared(state).ballot?.submitted.length,1);
  assert.deepEqual(JSON.parse(projectSecureShared(state).stateJson!).votes,{});
  assert.equal(vote(state,'u0','u2'),state);
  assert.throws(()=>send(state,'u0',{type:'close',key}),/online/);
  state=applySecureShared(state,{type:'submit',key,value:'u0'},'u1','u0',people,original.match,1000);
  state=vote(state,'u2','u1'); state=vote(state,'u3','u1');
  assert.equal(state.ballot,undefined);
  const projected=JSON.parse(projectSecureShared(state).stateJson!);
  assert.equal(projected.phase,'reveal');
  assert.equal(projected.history[0].counts.Bia,3); assert.deepEqual(projected.votes,{});
  assert.throws(()=>send(state,'u1',{type:'submit',key,value:'u2'}),/mudou/);
});
test('host can finish partial votes only for absent seats, no fabricated vote',()=>{
  let state=open('mais-provavel',{mode:'secret',rounds:5,categories:['dia-a-dia']},'START_VOTING');
  state=vote(state,'u0','u1');state=vote(state,'u1','u0');
  const changed=people.map((p,i)=>i>=2?{...p,status:'offline' as const}:p);
  state=send(state,'u0',{type:'close',key:state.ballot!.view.key},changed);
  const result=JSON.parse(projectSecureShared(state).stateJson!).history[0];
  assert.equal(Object.values(result.counts).reduce((a,b)=>Number(a)+Number(b),0),2);
});
test('rating, wave and ranking collect in parallel without exposing values until reveal',()=>{
  const cases:[GameId,unknown,unknown[]][]=[
    ['jogo-da-nota',{rounds:5,mode:'amigo',categories:['comida']},[5,5,6,7]],
    ['mesma-onda',{rounds:5},['casa','casa','mar','casa']],
    ['ranking',{rounds:5,group:true,categories:[]},Array.from({length:4},()=>[0,1,2,3,4])],
  ];
  for(const [game,config,values] of cases) {
    let state=open(game,config);
    const key=state.ballot!.view.key;
    const pub=projectSecureShared(state);
    assert.equal(pub.ballot?.eligible.length,4);
    state=vote(state,'u3',values[3]);state=vote(state,'u1',values[1]);
    const partial=JSON.parse(projectSecureShared(state).stateJson!);
    assert.deepEqual(game==='jogo-da-nota'?partial.grades:partial.answers,{});
    state=vote(state,'u0',values[0]);state=vote(state,'u2',values[2]);
    assert.equal(state.ballot,undefined,game);
    assert.equal(JSON.parse(state.match.stateJson!).phase,'reveal',game);
    assert.throws(()=>send(state,'u0',{type:'submit',key,value:values[0]}));
  }
});
test('incomplete non-vote round cancels neutrally, old key cannot apply to new ballot',()=>{
  let state=open('mesma-onda',{rounds:5});const key=state.ballot!.view.key;
  state=vote(state,'u0','casa');
  state=send(state,'u0',{type:'close',key},people.map((p,i)=>i?{...p,status:'offline' as const}:p));
  const before=JSON.parse(state.match.stateJson!);
  assert.equal(before.phase,'intro');assert.deepEqual(before.ledger,[]);
  state=send(state,'u0',{type:'action',action:{type:'START'}});
  assert.notEqual(state.ballot!.view.key,key);
  assert.throws(()=>send(state,'u1',{type:'submit',key,value:'casa'}));
});
test('ranking pairs keep team scoring units and one representative per team',()=>{
  let state=open('ranking',{rounds:5,group:true,categories:[],teams:[['Ana','Bia'],['Caio','Duda']]});
  assert.deepEqual(state.ballot!.view.eligible.map(p=>p.name),['Ana & Bia','Caio & Duda']);
  assert.throws(()=>vote(state,'u1',[0,1,2,3,4]),/participa/);
  state=vote(state,'u0',[0,1,2,3,4]);state=vote(state,'u2',[0,1,2,3,4]);
  assert.equal(JSON.parse(state.match.stateJson!).phase,'reveal');
});
test('impostor cards and live vote targets are separated, concurrent votes auto reveal',()=>{
  let s=startSecureLegacy('impostor',people,'u0');
  const id=s.id;
  const act=(uid:string,type:string,payload?:Record<string,unknown>,seq=s.state.sequence)=>{s=applySecureLegacy(s,{id:uid+type+seq,uid,type,payload,expectedSequence:seq},uid,'u0',people,id,1000);};
  assert.equal(Object.keys(s.privateByUid).length,4);
  assert.ok(!JSON.stringify(projectSecureLegacy(s)).includes('"role"'));
  act('u0','START_REVEAL');
  for(const p of people)act(p.uid,'MARK_REVEALED',{generation:0});
  act('u0','START_VOTE');
  const seq=s.state.sequence;
  act('u0','CAST_VOTE',{targetUid:'u1'},seq);
  assert.deepEqual((projectSecureLegacy(s).publicState as {votesByVoter:unknown}).votesByVoter,{u0:'submitted'});
  assert.throws(()=>act('u0','REVEAL_RESULT'),/votos/);
  for(const p of people.slice(1))act(p.uid,'CAST_VOTE',{targetUid:'u0'},seq);
  assert.equal(s.state.phase,'finished');
  assert.ok(Object.values((projectSecureLegacy(s).publicState as {votesByVoter:Record<string,string>}).votesByVoter).every(v=>v==='submitted'));
});
test('charades personal projection does not leak future queue',()=>{
  const state=startSecureLegacy('mimica',people,'u0');
  const mine=Object.values(state.privateByUid).find(v=>Boolean((v as {currentTerm?:unknown})?.currentTerm));
  const projected=projectLegacyPrivate('mimica',mine);
  assert.ok(projected);assert.equal(Object.prototype.hasOwnProperty.call(projected,'queue'),false);
});
