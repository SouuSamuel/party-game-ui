import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { doubtChallenges } from './content';

/**
 * "Desafio do Duvido": players take turns raising a bet ("I can name 6 countries in Europe")
 * until someone says "Duvido!". The last bidder must name that many items before time runs out.
 * Made it: bidder scores the bet. Failed: the doubter scores the bet.
 */
export type DoubtConfig = { rounds: number; seconds: number };
export type DoubtPhase = 'bidding' | 'proving' | 'result' | 'final';

export type DoubtState = {
  config: DoubtConfig;
  players: string[];
  challenges: Array<{ id: string; text: string }>;
  round: number;
  phase: DoubtPhase;
  turn: number;
  bid: number;
  bidder?: string;
  doubter?: string;
  count: number;
  endsAt?: number;
  success?: boolean;
  ledger: ScoreLedger;
};

export type DoubtAction =
  | { type: 'BID'; value: number }
  | { type: 'DOUBT'; now: number }
  | { type: 'COUNT'; delta: 1 | -1 }
  | { type: 'TIME_UP' }
  | { type: 'GIVE_UP' }
  | { type: 'NEXT' };

export const DOUBT_MIN_PLAYERS = 3;

export function currentTurnPlayer(state: Pick<DoubtState, 'players' | 'turn'>) {
  return state.players[state.turn % state.players.length];
}

function startOfRound(round: number, players: readonly string[]) {
  return round % players.length;
}

function finish(state: DoubtState, success: boolean): DoubtState {
  const winner = success ? state.bidder : state.doubter;
  const ledger = winner ? addScore(state.ledger, { key: `r${state.round}`, playerId: winner, points: state.bid }) : state.ledger;
  return { ...state, phase: 'result', success, endsAt: undefined, ledger };
}

const allChallenges = doubtChallenges.map((text, index) => ({ id: `doubt-${index + 1}`, text }));

export const doubtModule: GameModule<DoubtState, DoubtAction, DoubtConfig> = {
  createInitialState(config, players, options = {}) {
    const count = Math.max(1, Math.min(config.rounds, allChallenges.length));
    return {
      config: { ...config, rounds: count },
      players: [...players],
      challenges: drawItems(allChallenges, count, options.random, options.excludeContentIds),
      round: 0,
      phase: 'bidding',
      turn: 0,
      bid: 0,
      count: 0,
      ledger: []
    };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'BID': {
        if (state.phase !== 'bidding' || !Number.isInteger(action.value) || action.value <= state.bid || action.value > 50) return state;
        return { ...state, bid: action.value, bidder: currentTurnPlayer(state), turn: state.turn + 1 };
      }
      case 'DOUBT':
        if (state.phase !== 'bidding' || !state.bidder) return state;
        return { ...state, phase: 'proving', doubter: currentTurnPlayer(state), count: 0, endsAt: action.now + state.config.seconds * 1000 };
      case 'COUNT': {
        if (state.phase !== 'proving') return state;
        const count = Math.max(0, state.count + action.delta);
        const next = { ...state, count };
        return count >= state.bid ? finish(next, true) : next;
      }
      case 'TIME_UP':
      case 'GIVE_UP':
        return state.phase === 'proving' ? finish(state, false) : state;
      case 'NEXT': {
        if (state.phase !== 'result') return state;
        const round = state.round + 1;
        if (round >= state.challenges.length) return { ...state, phase: 'final' };
        return { ...state, round, phase: 'bidding', turn: startOfRound(round, state.players), bid: 0, bidder: undefined, doubter: undefined, count: 0, success: undefined };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  usedContentIds: (state) => state.challenges.map((challenge) => challenge.id)
};

export function doubtRanking(state: DoubtState) {
  return ranking(state.ledger, state.players);
}
