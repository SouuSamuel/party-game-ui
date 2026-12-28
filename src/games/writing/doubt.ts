import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { teamName, validTeams } from '../engine/teams';
import { doubtChallenges, doubtTopics } from './content';

/**
 * "Desafio do Duvido": players take turns raising a bet ("I can name 6 countries in Europe")
 * until someone says "Duvido!". The last bidder must name that many items before time runs out.
 * Made it: bidder scores the bet. Failed: the doubter scores the bet.
 *
 * Pairs mode: each round one member of every pair is the caller and bets on the partner
 * ("acho que o Bruno fala 5"). The partner of the last bidder must prove it. Points go to the pair.
 */
export type DoubtConfig = { topic?: string; rounds: number; seconds: number; teams?: string[][] };
export type DoubtPhase = 'bidding' | 'proving' | 'result' | 'final';

export type DoubtState = {
  config: DoubtConfig;
  /** Who bids and scores: players in solo, pair names ("Ana & Bruno") in pairs mode. */
  players: string[];
  /** Pairs mode only: members of each entry of `players`, same order. */
  teams?: string[][];
  challenges: Array<{ id: string; text: string }>;
  /** A shuffled reserve, shared online, so replacing content is deterministic on every device. */
  reserveChallenges?: Array<{ id: string; text: string }>;
  skippedChallengeIds?: string[];
  round: number;
  phase: DoubtPhase;
  turn: number;
  bid: number;
  bidder?: string;
  doubter?: string;
  count: number;
  endsAt?: number;
  success?: boolean;
  successes?: { playerId: string; value: number }[];
  ledger: ScoreLedger;
};

export type DoubtAction =
  | { type: 'BID'; value: number }
  | { type: 'SKIP_CHALLENGE'; challengeId: string }
  | { type: 'DOUBT'; now: number }
  | { type: 'COUNT'; delta: 1 | -1 }
  | { type: 'TIME_UP' }
  | { type: 'GIVE_UP' }
  | { type: 'NEXT' };

export const DOUBT_MIN_PLAYERS = 3;

function membersOf(state: Pick<DoubtState, 'players' | 'teams'>, unit: string | undefined) {
  if (!unit || !state.teams) return undefined;
  return state.teams[state.players.indexOf(unit)];
}

/** Pairs mode: who talks for the pair this round. Solo: the player. */
export function callerOf(state: Pick<DoubtState, 'players' | 'teams' | 'round'>, unit: string | undefined) {
  const members = membersOf(state, unit);
  return members ? members[state.round % members.length] : unit;
}

/** Pairs mode: who has to name the items (the caller's partner). Solo: the player. */
export function performerOf(state: Pick<DoubtState, 'players' | 'teams' | 'round'>, unit: string | undefined) {
  const members = membersOf(state, unit);
  return members ? members[(state.round + 1) % members.length] : unit;
}

export function currentTurnPlayer(state: Pick<DoubtState, 'players' | 'turn'>) {
  return state.players[state.turn % state.players.length];
}

function startOfRound(round: number, players: readonly string[]) {
  return round % players.length;
}

function finish(state: DoubtState, success: boolean): DoubtState {
  const winner = success ? state.bidder : state.doubter;
  const ledger = winner ? addScore(state.ledger, { key: `r${state.round}`, playerId: winner, points: state.bid }) : state.ledger;
  return { ...state, phase: 'result', success, endsAt: undefined, ledger, successes: success && winner ? [...(state.successes ?? []), { playerId: winner, value: state.bid }] : state.successes };
}

const allChallenges = doubtChallenges.map((text, index) => ({ id: `doubt-${index + 1}`, text }));

/** Old online matches might not yet contain a reserve; use a deterministic fallback. */
function remainingChallenges(state: DoubtState) {
  if (state.reserveChallenges) return state.reserveChallenges;
  const used = new Set([...state.challenges.map((challenge) => challenge.id), ...(state.skippedChallengeIds ?? [])]);
  const selected = allChallenges.filter((_, i) => doubtTopics[i] === state.config.topic);
  return (selected.length ? selected : allChallenges).filter((challenge) => !used.has(challenge.id));
}

export function canSkipDoubtChallenge(state: DoubtState) {
  return state.phase === 'bidding' && state.bid === 0 && !state.bidder && remainingChallenges(state).length > 0;
}

export const doubtModule: GameModule<DoubtState, DoubtAction, DoubtConfig> = {
  createInitialState(config, players, options = {}) {
    const selected = allChallenges.filter((_, i) => doubtTopics[i] === config.topic);
    const pool = selected.length ? selected : allChallenges;
    const count = Math.max(1, Math.min(config.rounds, pool.length));
    const teams = validTeams(config.teams, players);
    const challenges = drawItems(pool, pool.length, options.random, options.excludeContentIds);
    return {
      config: { ...config, rounds: count, teams },
      players: teams ? teams.map(teamName) : [...players],
      teams,
      challenges: challenges.slice(0, count),
      reserveChallenges: challenges.slice(count),
      skippedChallengeIds: [],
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
      case 'SKIP_CHALLENGE': {
        const current = state.challenges[state.round];
        if (!current || current.id !== action.challengeId || !canSkipDoubtChallenge(state)) return state;
        const [replacement, ...reserveChallenges] = remainingChallenges(state);
        if (!replacement) return state;
        const challenges = [...state.challenges];
        challenges[state.round] = replacement;
        return { ...state, challenges, reserveChallenges, skippedChallengeIds: [...(state.skippedChallengeIds ?? []), current.id] };
      }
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
  turn: (state) => {
    if (state.phase === 'bidding') return { actors: [callerOf(state, currentTurnPlayer(state)) ?? currentTurnPlayer(state)] };
    if (state.phase !== 'proving') return undefined;
    const performer = performerOf(state, state.bidder);
    const everyone = state.teams ? state.teams.flat() : state.players;
    const counters = everyone.filter((player) => player !== performer);
    return { actors: counters.length > 0 ? counters : everyone };
  },
  usedContentIds: (state) => [...state.challenges.map((challenge) => challenge.id), ...(state.skippedChallengeIds ?? [])]
};

export function doubtRanking(state: DoubtState) {
  return ranking(state.ledger, state.players);
}
