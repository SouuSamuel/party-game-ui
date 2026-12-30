import { mostLikelyModule, closeRound as closeMostLikely, type MostLikelyState } from '../../games/most-likely/state';
import { ratingModule, type RatingState } from '../../games/rating/state';
import { waveModule, normalizeAnswer, type WaveState } from '../../games/writing/wave';
import { rankingModule, type RankingState } from '../../games/ranking/state';
import { mostLikelyCategories } from '../../games/most-likely/content';
import { ratingCategories } from '../../games/rating/content';
import { validTeams, teamName } from '../../games/engine/teams';
import type { GameModule } from '../../games/engine/types';
import type { OnlineParticipant } from '../types';
import { applyMutation, emptyMatch, parseJson, playAgainMutation, resetMutation, startMutation, dispatchMutation, type OnlineMatch } from '../match/sync';
import type { GameId } from '../../games/types';

export const SECURE_SHARED_GAMES = ['mais-provavel', 'jogo-da-nota', 'mesma-onda', 'ranking'] as const;
export const SECURE_LEGACY_GAMES = ['impostor', 'mimica', 'contato', 'frase', 'nota'] as const;
export function supportsSecureShared(gameId: string): boolean { return (SECURE_SHARED_GAMES as readonly string[]).includes(gameId); }
export function supportsSecureLegacy(gameId: string): boolean { return (SECURE_LEGACY_GAMES as readonly string[]).includes(gameId); }

type Input = string | number | number[];
export type BallotView = {
  key: string; kind: 'vote' | 'grade' | 'word' | 'order'; prompt: string;
  eligible: { uid: string; name: string }[]; submitted: string[];
  options?: string[]; target?: string;
};
export type SecureShared = { match: OnlineMatch; ballot?: { view: BallotView; values: Record<string, Input>; orderMap?: number[] } };
export type SharedCommand =
  | { type: 'start'; config: unknown }
  | { type: 'action'; action: { type: string; id?: string } }
  | { type: 'replay' | 'reset' }
  | { type: 'submit'; key: string; value: unknown }
  | { type: 'close'; key: string };
type SharedState = MostLikelyState | RatingState | WaveState | RankingState;
const modules = { 'mais-provavel': mostLikelyModule, 'jogo-da-nota': ratingModule, 'mesma-onda': waveModule, ranking: rankingModule };
function moduleFor(gameId: GameId) { return modules[gameId as keyof typeof modules] as unknown as GameModule<SharedState, {type: string; [key: string]: unknown}, unknown>; }
function ensure(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
const owns = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const active = (players: readonly OnlineParticipant[]) => players.filter(p => p.status !== 'left').sort((a,b)=>a.joinedAt-b.joinedAt || a.uid.localeCompare(b.uid));
export function newSecureShared(gameId: GameId): SecureShared { ensure(supportsSecureShared(gameId), 'Jogo não migrado.'); return { match: emptyMatch(gameId) }; }

function validateConfig(gameId: GameId, input: unknown, names: string[]) {
  ensure(input && typeof input === 'object', 'Configuração inválida.');
  const v = input as Record<string, unknown>;
  ensure(Number.isInteger(v.rounds) && Number(v.rounds) > 0 && Number(v.rounds) <= 20, 'Quantidade de rodadas inválida.');
  const categories = Array.isArray(v.categories) && v.categories.every(c=>typeof c === 'string') ? v.categories as string[] : [];
  let teams: string[][] | undefined;
  if (v.teams !== undefined) {
    ensure(Array.isArray(v.teams) && v.teams.every(t=>Array.isArray(t)&&t.every(n=>typeof n==='string')), 'Equipes inválidas.');
    teams = validTeams(v.teams as string[][], names);
    ensure(teams && teams.flat().length===names.length, 'Equipes incompletas.');
  }
  if (gameId === 'mais-provavel') {
    ensure(v.mode === 'secret' || v.mode === 'quick', 'Modo inválido.');
    ensure(categories.length && categories.every(c=>mostLikelyCategories.some(x=>x.id===c)), 'Categorias inválidas.');
    return { rounds:v.rounds, mode:v.mode, categories };
  }
  if (gameId === 'jogo-da-nota') {
    ensure(['media','amigo','dupla'].includes(String(v.mode)), 'Modo inválido.');
    ensure(categories.length && categories.every(c=>ratingCategories.some(x=>x.id===c)), 'Categorias inválidas.');
    ensure(v.mode!=='dupla'||teams,'Equipes obrigatórias.');
    return {rounds:v.rounds,mode:v.mode,categories,teams};
  }
  if (gameId === 'mesma-onda') return {rounds:v.rounds,teams};
  return { rounds:v.rounds, group:v.group===true, categories, teams };
}

function viewFor(state: SharedState, gameId: GameId, match: OnlineMatch, people: OnlineParticipant[]): SecureShared['ballot'] {
  const names = 'order' in state ? state.order : state.players;
  const teamList=gameId==='ranking'?(state as RankingState).config.teams:undefined;
  const eligible = names.flatMap(name=>{
    const leader=teamList?.find(team=>teamName(team)===name)?.[0]??name;
    const seat=people.find(p=>p.name===leader);
    return seat?[{uid:seat.uid,name}]:[];
  });
  ensure(eligible.length===names.length, 'Participantes mudaram. Configure novamente.');
  const view: BallotView = {key: match.instanceId+':'+match.seq, kind:'vote', prompt:'', eligible, submitted:[]};
  let orderMap: number[] | undefined;
  if (gameId==='mais-provavel') { view.prompt='Quem é mais provável de '+(state as MostLikelyState).prompts[state.round].text+'?'; }
  else if (gameId==='jogo-da-nota') {
    const s=state as RatingState; view.kind='grade'; view.prompt=s.topics[s.round].text; if(s.config.mode==='amigo') view.target=s.order[0];
  } else if (gameId==='mesma-onda') { view.kind='word'; view.prompt=(state as WaveState).prompts[state.round].word; }
  else { const r=(state as RankingState).rounds[state.round]; view.kind='order'; view.prompt=r.set.criterion; orderMap=r.shown; view.options=r.shown.map(i=>r.set.items[i].label); }
  return {view,values:{},orderMap};
}

function validInput(view: BallotView, uid: string, value: unknown): value is Input {
  if(view.kind==='vote') return typeof value==='string'&&value!==uid&&view.eligible.some(p=>p.uid===value);
  if(view.kind==='grade') return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=10;
  if(view.kind==='word') return typeof value==='string'&&value.trim().length>0&&value.trim().length<=40&&Boolean(normalizeAnswer(value));
  const size=view.options?.length??0;
  return Array.isArray(value)&&value.length===size&&new Set(value).size===size&&value.every(i=>Number.isInteger(i)&&i>=0&&i<size);
}

function finish(shared: SecureShared, uid: string, partial: boolean): SecureShared {
  const {match,ballot}=shared; ensure(ballot,'Votação encerrada.');
  let state=parseJson<SharedState>(match.stateJson)!;
  const module=moduleFor(match.gameId);
  if(partial && ballot.view.kind!=='vote') {
    // A cancelled incomplete round is neutral; no made-up grades or answers.
    state={...state,phase:'intro'} as SharedState;
  } else if(ballot.view.kind==='vote') {
    const votes=Object.fromEntries(ballot.view.eligible.filter(p=>owns(ballot.values,p.uid)).map(p=>[p.name,ballot.view.eligible.find(t=>t.uid===ballot.values[p.uid])!.name]));
    state=closeMostLikely({...state as MostLikelyState,votes});
  } else {
    for(const p of ballot.view.eligible) {
      state=module.applyAction(state,{type:'READY'});
      const value=ballot.values[p.uid];
      const action=ballot.view.kind==='grade'?{type:'GRADE',value}:ballot.view.kind==='word'?{type:'ANSWER',text:value}:{type:'SUBMIT',order:(value as number[]).map(i=>ballot.orderMap![i])};
      const next=module.applyAction(state,action);
      ensure(next!==state,'Resposta inválida.'); state=next;
    }
    ensure(state.phase==='reveal','Não foi possível concluir a rodada.');
  }
  const result=applyMutation(match,uid,null,()=>({stateJson:JSON.stringify(state)}));
  ensure(result.status==='committed','Partida inválida.');
  return {match:result.match};
}

export function applySecureShared(shared: SecureShared, command: SharedCommand, uid: string, hostUid: string, people: OnlineParticipant[], expected: {instanceId?:string;seq:number}, now=Date.now()): SecureShared {
  const {match,ballot}=shared;
  const participant=people.find(p=>p.uid===uid&&p.status!=='left');
  ensure(participant,'Você não está na sala.');
  ensure(match.instanceId===expected.instanceId,'A partida mudou.');
  const host=uid===hostUid;
  if(command.type==='submit'||command.type==='close') {
    ensure(ballot&&ballot.view.key===command.key,'Esta votação já mudou.');
    if(command.type==='submit') {
      ensure(ballot.view.eligible.some(p=>p.uid===uid),'Você não participa desta rodada.');
      if(owns(ballot.values,uid)) return shared;
      ensure(validInput(ballot.view,uid,command.value),'Resposta inválida.');
      const view={...ballot.view,submitted:[...ballot.view.submitted,uid]};
      const next={match,ballot:{...ballot,view,values:{...ballot.values,[uid]:command.value}}};
      return view.submitted.length===view.eligible.length?finish(next,uid,false):next;
    }
    ensure(host,'Somente o anfitrião pode encerrar.');
    const missing=ballot.view.eligible.filter(p=>!owns(ballot.values,p.uid));
    ensure(missing.length>0&&missing.every(p=>{const seat=people.find(x=>x.uid===p.uid);return !seat||seat.status==='left'||seat.status==='offline'||now-seat.lastSeenAt>45000;}),'Ainda há participantes online sem responder.');
    ensure(ballot.view.kind!=='vote'||ballot.view.submitted.length>=2,'É necessário pelo menos dois votos.');
    return finish(shared,uid,true);
  }
  ensure(host,'Somente o anfitrião controla a rodada.');
  ensure(match.seq===expected.seq&&!ballot,'A rodada mudou ou está em votação.');
  const module=moduleFor(match.gameId);
  const state=parseJson<SharedState>(match.stateJson);
  let mutation;
  if(command.type==='start') {
    const names=active(people).map(p=>p.name);
    ensure(names.length>= (match.gameId==='ranking'?2:3)&&names.length<=12&&new Set(names).size===names.length,'Quantidade de jogadores inválida.');
    ensure(!names.some(n=>['__proto__','constructor','prototype'].includes(n)),'Nome de jogador inválido.');
    const config=validateConfig(match.gameId,command.config,names);
    const units=match.gameId==='ranking'&&'teams' in config&&config.teams?config.teams.map(teamName):names;
    mutation=startMutation(module,config,units);
  } else if(command.type==='replay') { ensure(state?.phase==='final','Partida ainda em andamento.'); mutation=playAgainMutation(module); }
  else if(command.type==='reset') { ensure(state?.phase==='final','Partida ainda em andamento.'); mutation=resetMutation(module); }
  else if(command.type==='action') {
    ensure(state&&['START','START_VOTING','NEXT','SKIP','SKIP_CONTENT'].includes(command.action.type),'Ação inválida.');
    mutation=dispatchMutation(module,command.action);
  } else throw new Error('Comando inválido.');
  const result=applyMutation(match,uid,match.seq,mutation);
  ensure(result.status==='committed','Ação não disponível.');
  const nextState=parseJson<SharedState>(result.match.stateJson);
  return nextState?.phase==='handoff'
    ? {match:result.match,ballot:viewFor(nextState,match.gameId,result.match,people)}
    : {match:result.match};
}

/** Public projection never contains individual live votes, ratings or answers. */
export function projectSecureShared(shared: SecureShared): OnlineMatch {
  const {match,ballot}=shared;
  const state=parseJson<SharedState>(match.stateJson);
  if(!state) return {...match,secure:true};
  let publicState: SharedState=state;
  if(match.gameId==='mais-provavel') publicState={...state as MostLikelyState,votes:{}};
  if(ballot) {
    if(match.gameId==='jogo-da-nota') publicState={...state as RatingState,grades:{}};
    if(match.gameId==='mesma-onda'||match.gameId==='ranking') publicState={...state,answers:{}} as SharedState;
  }
  if(match.gameId==='ranking') {
    const s=publicState as RankingState;
    const redact=(r:RankingState['rounds'][number])=>({...r,set:{...r.set,items:r.shown.map(i=>({label:r.set.items[i].label,detail:''}))},shown:r.shown.map((_,i)=>i)});
    publicState={...s,rounds:s.rounds.map((r,i)=>i===s.round&&['reveal','final'].includes(s.phase)?r:redact(r)),reserve:s.reserve?.map(redact)};
  }
  return {...match,secure:true,stateJson:JSON.stringify(publicState),...(ballot?{ballot:ballot.view}:{})};
}
