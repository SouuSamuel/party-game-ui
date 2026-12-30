import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { promptsForCategories, type MostLikelyCategoryId, type MostLikelyPrompt } from './content';

/**
 * "Quem é Mais Provável?" rules, as pure functions.
 * secret: each player votes in private (pass the phone); players who vote with the majority score 1 point.
 * quick: the phone only shows the prompts; everyone points at someone on 3, no score.
 */
export type MostLikelyMode = 'secret' | 'quick';

export type MostLikelyConfig = {
  rounds: number;
  mode: MostLikelyMode;
  categories: MostLikelyCategoryId[];
};

export type MostLikelyRoundResult = {
  prompt: MostLikelyPrompt;
  counts: Record<string, number>;
  leaders: string[];
  /** Voters who picked one of the leaders (scored this round). */
  matchedMajority: string[];
};

export type MostLikelyPhase = 'intro' | 'handoff' | 'vote' | 'reveal' | 'final';

export type MostLikelyState = {
  config: MostLikelyConfig;
  players: string[];
  prompts: MostLikelyPrompt[];
  reserve?: MostLikelyPrompt[];
  skipped?: string[];
  round: number;
  phase: MostLikelyPhase;
  voterIndex: number;
  votes: Record<string, string>;
  history: MostLikelyRoundResult[];
  ledger: ScoreLedger;
};

export type MostLikelyAction =
  | { type: "SKIP"; id: string }
  | { type: 'START_VOTING' }
  | { type: 'READY' }
  | { type: 'VOTE'; target: string }
  | { type: 'NEXT' };

export const MOST_LIKELY_ROUND_OPTIONS = [5, 10, 15, 20] as const;
export const MOST_LIKELY_MIN_PLAYERS = 3;

function clampRounds(rounds: number, available: number) {
  return Math.max(1, Math.min(Math.round(rounds) || 1, available));
}

export function currentPrompt(state: MostLikelyState) {
  return state.prompts[state.round];
}

export function currentVoter(state: MostLikelyState) {
  return state.players[state.voterIndex];
}

/** Players the current voter can pick (anyone but themselves). */
export function voteOptions(state: MostLikelyState) {
  const voter = currentVoter(state);
  return state.players.filter((player) => player !== voter);
}

export function countVotes(votes: Record<string, string>, players: readonly string[]) {
  const counts: Record<string, number> = {};
  for (const player of players) counts[player] = 0;
  for (const target of Object.values(votes)) counts[target] = (counts[target] ?? 0) + 1;
  return counts;
}

export function voteLeaders(counts: Record<string, number>) {
  const max = Math.max(0, ...Object.values(counts));
  if (max === 0) return [];
  return Object.keys(counts).filter((player) => counts[player] === max);
}

export function closeRound(state: MostLikelyState): MostLikelyState {
  const prompt = currentPrompt(state);
  const counts = countVotes(state.votes, state.players);
  const leaders = voteLeaders(counts);
  const matchedMajority = Object.entries(state.votes)
    .filter(([, target]) => leaders.includes(target))
    .map(([voter]) => voter);
  const ledger = addScores(
    state.ledger,
    matchedMajority.map((voter) => ({ key: `r${state.round}:${voter}:maioria`, playerId: voter, points: 1 }))
  );
  return { ...state, phase: 'reveal', ledger, history: [...state.history, { prompt, counts, leaders, matchedMajority }] };
}

function nextRound(state: MostLikelyState): MostLikelyState {
  const round = state.round + 1;
  if (round >= state.prompts.length) return { ...state, phase: 'final' };
  return { ...state, round, phase: 'intro', voterIndex: 0, votes: {} };
}

export const mostLikelyModule: GameModule<MostLikelyState, MostLikelyAction, MostLikelyConfig> = {
  createInitialState(config, players, options = {}) {
    const pool = promptsForCategories(config.categories);
    const rounds = clampRounds(config.rounds, pool.length);
    const deck = drawItems(pool, pool.length, options.random, options.excludeContentIds);
    return {
      config: { ...config, rounds },
      players: [...players],
      prompts: deck.slice(0, rounds),
      reserve: deck.slice(rounds),
      round: 0,
      phase: 'intro',
      voterIndex: 0,
      votes: {},
      history: [],
      ledger: []
    };
  },

  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP': {
        if (state.phase !== 'intro' || !state.reserve?.length || currentPrompt(state)?.id !== action.id) return state;
        const [replacement, ...reserve] = state.reserve;
        const prompts = [...state.prompts];
        const skipped = [...(state.skipped ?? []), prompts[state.round].id];
        prompts[state.round] = replacement;
        return { ...state, prompts, reserve, skipped };
      }
      case 'START_VOTING':
        if (state.phase !== 'intro') return state;
        if (state.config.mode === 'quick') return nextRound(state);
        return { ...state, phase: 'handoff', voterIndex: 0, votes: {} };
      case 'READY':
        return state.phase === 'handoff' ? { ...state, phase: 'vote' } : state;
      case 'VOTE': {
        const voter = currentVoter(state);
        if (state.phase !== 'vote' || !voter || state.votes[voter]) return state;
        if (action.target === voter || !state.players.includes(action.target)) return state;
        const voted = { ...state, votes: { ...state.votes, [voter]: action.target } };
        const voterIndex = state.voterIndex + 1;
        if (voterIndex >= state.players.length) return closeRound(voted);
        return { ...voted, voterIndex, phase: 'handoff' };
      }
      case 'NEXT':
        return state.phase === 'reveal' ? nextRound(state) : state;
      default:
        return state;
    }
  },

  turn(state) {
    const voter = currentVoter(state);
    if ((state.phase === 'handoff' || state.phase === 'vote') && voter) return { actors: [voter], hiddenFrom: 'non-actors', waitText: 'O voto é secreto.' };
    return undefined;
  },

  isFinished(state) {
    return state.phase === 'final';
  },

  usedContentIds(state) {
    return [...state.prompts.map((prompt) => prompt.id), ...(state.skipped ?? [])];
  }
};

export function finalRanking(state: MostLikelyState) {
  return ranking(state.ledger, state.players);
}

/** Who received the most votes over the whole match (ties included). */
export function mostVotedOverall(state: MostLikelyState) {
  const totals: Record<string, number> = {};
  for (const player of state.players) totals[player] = 0;
  for (const result of state.history) {
    for (const [player, count] of Object.entries(result.counts)) totals[player] = (totals[player] ?? 0) + count;
  }
  const leaders = voteLeaders(totals);
  return { players: leaders, votes: leaders.length > 0 ? totals[leaders[0]] : 0 };
}
