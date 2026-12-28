import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingModule } from '../src/games/rating/state';
import { rankingModule } from '../src/games/ranking/state';
import { waveModule } from '../src/games/writing/wave';
import { storyModule } from '../src/games/writing/story';
import { battleModule } from '../src/games/writing/battle';
import { quizModule, quizTypes } from '../src/games/quiz/state';
import { hiddenQuestionModule } from '../src/games/hidden-question/state';
import { whoAmIModule, currentIdentity } from '../src/games/who-am-i/state';
import { mostLikelyModule } from '../src/games/most-likely/state';
import { songEmojiModule } from '../src/games/music/state';
import { bestHighlight, countAchievements, streakAchievements } from '../src/games/engine/matchHighlights';
import { ranking } from '../src/games/engine/scoreboard';
const players = ['Ana','Bia','Caio','Davi'];
// Identical state and action produce an identical replacement after JSON synchronization.
function neutral<S extends { reserve?: unknown[]; ledger?: unknown; phase: string }>(state: S, apply: (state: S, action: { type:'SKIP_CONTENT'; id:string }) => S, id: (s:S)=>string) {
  const action = { type:'SKIP_CONTENT' as const, id:id(state) };
  const next = apply(state, action);
  assert.notEqual(id(next), id(state));
  assert.deepEqual(next.ledger,state.ledger);
  assert.equal(next.reserve?.length,(state.reserve?.length ?? 0)-1);
  assert.deepEqual(JSON.parse(JSON.stringify(apply(JSON.parse(JSON.stringify(state)),action))),JSON.parse(JSON.stringify(next)));
  assert.equal(apply(next,action),next);
  const exhausted = {...next,reserve:[]};
  assert.equal(apply(exhausted,{type:'SKIP_CONTENT',id:id(exhausted)}),exhausted);
  return next;
}
test('neutral skip: rating, wave, ranking, quiz, hidden questions, story preserve the round',()=>{
  const rating=ratingModule.createInitialState({rounds:5,mode:'media',categories:[]},players);
  const r=neutral(rating,ratingModule.applyAction,s=>s.topics[s.round].id);
  assert.equal(r.round,rating.round);assert.equal(r.topics.length,rating.topics.length);
  const wave=waveModule.createInitialState({rounds:5},players);
  const w=neutral(wave,waveModule.applyAction,s=>s.prompts[s.round].id);
  assert.equal(w.round,wave.round);
  const rank=rankingModule.createInitialState({rounds:5,group:true,categories:[]},players);
  const rr=neutral(rank,rankingModule.applyAction,s=>s.rounds[s.round].set.id);assert.equal(rr.round,rank.round);
  const quiz=quizModule.createInitialState({rounds:10,types:quizTypes.map(t=>t.id),categories:[],seconds:0},players);
  const q=neutral(quiz,quizModule.applyAction,s=>s.questions[s.index].id);assert.equal(q.index,quiz.index);
  const hidden=hiddenQuestionModule.createInitialState({mode:'typed',rotations:2,earlyGuess:true,tricks:false},players);
  const h=neutral(hidden,hiddenQuestionModule.applyAction,s=>s.items[s.round].id);assert.equal(h.round,hidden.round);assert.ok(h.items.every(i=>!i.trick));
  const story=storyModule.createInitialState({laps:1},players);
  const st=neutral(story,storyModule.applyAction,s=>s.opener.id);assert.equal(st.totalTurns,story.totalTurns);
  const started=storyModule.applyAction(st,{type:'START'});
  assert.equal(storyModule.applyAction(started,{type:'SKIP_CONTENT',id:st.opener.id}),started);
});
test('category skip preserves letter and rejects stale taps and active timer',()=>{
  const s=battleModule.createInitialState({rounds:3,categoriesPerRound:3,seconds:60,simple:true},players);
  const current=s.rounds[0], action={type:'SKIP_CATEGORY' as const,round:0,category:current.categories[0]};
  const n=battleModule.applyAction(s,action);
  assert.notEqual(n.rounds[0].categories[0],current.categories[0]);
  assert.equal(n.rounds[0].letter,current.letter);assert.equal(n.rounds[0].categories.length,current.categories.length);
  assert.deepEqual(n.ledger,s.ledger);assert.equal(battleModule.applyAction(n,action),n);
  const started=battleModule.applyAction(n,{type:'START',now:0});
  assert.equal(battleModule.applyAction(started,{...action,category:n.rounds[0].categories[0]}),started);
});
test('who am I and opinion skip do not shrink scheduled turns; stale tap ignored',()=>{
  const s=whoAmIModule.createInitialState({seconds:60,turnsPerPlayer:2,categories:[]},players);
  const active=whoAmIModule.applyAction(s,{type:'START',now:0});
  const action={type:'SKIP' as const,now:20,id:currentIdentity(active).id};
  const n=whoAmIModule.applyAction(active,action);
  assert.equal(n.totalTurns,s.totalTurns);assert.equal(n.identities.length,s.identities.length);assert.equal(n.turn,0);assert.equal(whoAmIModule.applyAction(n,action),n);
  const asked=whoAmIModule.applyAction(n,{type:'QUESTION'});
  assert.equal(whoAmIModule.applyAction(asked,{...action,id:currentIdentity(n).id}),asked);
  const m=mostLikelyModule.createInitialState({rounds:6,mode:'quick',categories:[]},players);
  const a={type:'SKIP' as const,id:m.prompts[0].id};
  const b=mostLikelyModule.applyAction(m,a);assert.equal(b.prompts.length,m.prompts.length);assert.equal(mostLikelyModule.applyAction(b,a),b);
});
test('emoji song replacement resets clock without score or turn',()=>{
  const setup=songEmojiModule.createInitialState({turnsEach:2,seconds:30,filters:[]},players);
  const active=songEmojiModule.applyAction(setup,{type:'BEGIN',now:0});
  const n=neutral(active,songEmojiModule.applyAction,s=>s.items[s.index].id);
  assert.equal(n.startedAt,undefined);assert.equal(n.index,active.index);
});
test('highlights handle ties, actual achievements and empty matches',()=>{
  const ledger=[{key:'s0',playerId:'Ana',points:3},{key:'s2',playerId:'Ana',points:1},{key:'s1',playerId:'Bia',points:3}];
  assert.deepEqual(bestHighlight('Acertos',countAchievements(ledger,p=>p===3),'acertos'),[{label:'Acertos',value:'Ana · Bia — 1 acerto'}]);
  assert.deepEqual(bestHighlight('Sem dados',[],'pontos'),[]);
  assert.equal(streakAchievements(ledger,['Ana','Bia'],6,'s')[0].value,2);
  assert.deepEqual(ranking([],players).map(r=>r.position),[1,1,1,1]);
});

