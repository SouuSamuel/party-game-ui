import { getOnlineGameAdapter } from '../../games/online/registry';
import type { GameId } from '../../games/types';
import type { OnlineGameAction, OnlineGameEnvelope, OnlineParticipant } from '../types';
import { supportsSecureLegacy } from './shared';

export type SecureLegacy = { id: string; state: OnlineGameEnvelope; privateByUid: Record<string, unknown> };
const assertOk = (value: unknown, message: string) => { if(!value) throw new Error(message); };

export function startSecureLegacy(gameId: GameId, players: OnlineParticipant[], hostUid: string, config?: unknown): SecureLegacy {
  assertOk(supportsSecureLegacy(gameId),'Jogo não migrado.');
  const adapter=getOnlineGameAdapter(gameId);
  const active=players.filter(p=>p.status!=='left');
  const safeConfig=gameId==='nota'?{roundsCount: Math.max(1,Math.min(10, Number((config as {roundsCount?:number})?.roundsCount)||3))}:undefined;
  const permission=adapter.validateStart(active,safeConfig);
  if(!permission.ok) throw new Error(permission.message);
  const initial=adapter.createInitialState(safeConfig,active,hostUid);
  return {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),state:{gameId,protocolVersion:adapter.protocolVersion,phase:'playing',sequence:0,processedActionIds:[],publicState:initial.publicState},privateByUid:initial.privateStateByPlayer??{}};
}

type ImpostorView={stage:string;players:{uid:string}[];votesByVoter:Record<string,string>};
export function applySecureLegacy(current: SecureLegacy, action: OnlineGameAction, uid: string, hostUid: string, players: OnlineParticipant[], expectedId: string, now=Date.now()): SecureLegacy {
  assertOk(current.id===expectedId,'A partida mudou.');
  const actor=players.find(p=>p.uid===uid&&p.status!=='left');
  if(!actor) throw new Error('Você não está na sala.');
  assertOk(action.uid===uid&&typeof action.id==='string'&&action.id.length<=200&&typeof action.type==='string','Comando inválido.');
  if(current.state.processedActionIds.includes(action.id)) return current;
  const impostor=current.state.gameId==='impostor';
  const vote=impostor&&action.type==='CAST_VOTE';
  assertOk(vote||action.expectedSequence===current.state.sequence,'A rodada mudou.');
  if(vote) {
    const s=current.state.publicState as ImpostorView;
    assertOk(s.players.some(p=>p.uid===uid)&&action.payload?.targetUid!==uid,'Voto inválido.');
    if(Object.prototype.hasOwnProperty.call(s.votesByVoter,uid)) return current;
  }
  if(impostor&&action.type==='REVEAL_RESULT') {
    const s=current.state.publicState as ImpostorView;
    const missing=s.players.filter(p=>!Object.prototype.hasOwnProperty.call(s.votesByVoter,p.uid));
    assertOk(Object.keys(s.votesByVoter).length>=2&&missing.every(p=>{const seat=players.find(x=>x.uid===p.uid);return !seat||seat.status!=='online'||now-seat.lastSeenAt>45000;}),'Aguarde os votos dos participantes online.');
  }
  const adapter=getOnlineGameAdapter(current.state.gameId as GameId);
  const result=adapter.applyAction(current.state,action,actor,{hostUid,players,privateStateByPlayer:current.privateByUid});
  if(!result.ok) throw new Error(result.message);
  let next={...current,state:result.nextState,privateByUid:{...current.privateByUid,...result.privateStateByPlayer}};
  if(vote) {
    const s=next.state.publicState as ImpostorView;
    if(s.players.every(p=>Object.prototype.hasOwnProperty.call(s.votesByVoter,p.uid))) {
      const host=players.find(p=>p.uid===hostUid);
      if(host) {
        const revealed=adapter.applyAction(next.state,{id:action.id+':result',type:'REVEAL_RESULT',uid:hostUid},host,{hostUid,players,privateStateByPlayer:next.privateByUid});
        if(revealed.ok) next={...next,state:revealed.nextState,privateByUid:{...next.privateByUid,...revealed.privateStateByPlayer}};
      }
    }
  }
  return next;
}
export function projectSecureLegacy(current:SecureLegacy): OnlineGameEnvelope {
  const state={...current.state,processedActionIds:[],secureId:current.id};
  if(state.gameId!=='impostor') return state;
  const s=state.publicState as ImpostorView;
  return {...state,publicState:{...s,votesByVoter:Object.fromEntries(Object.keys(s.votesByVoter).map(uid=>[uid,'submitted']))}};
}
/** Avoid sending future charades draws to the acting phone. */
export function projectLegacyPrivate(gameId:string, value:unknown) {
  if(gameId!=='mimica'||!value||typeof value!=='object') return value;
  return {currentTerm:(value as {currentTerm?:unknown}).currentTerm};
}
