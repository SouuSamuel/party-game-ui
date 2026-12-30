import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, shuffleWith, type GameModule } from '../engine/types';
import type { ChallengeCategoryId } from '../quiz/categories';
import { groupSets, rankingSets, type RankingSet } from './content';

/**
 * "Ranking Impossível": each player, in secret, puts 5 items in order.
 * 1 point per item in the right position, +2 for a perfect order.
 */
export type RankingConfig = { group?: boolean; rounds: number; categories: ChallengeCategoryId[]; teams?: string[][] };
export type RankingPhase = 'intro' | 'handoff' | 'order' | 'reveal' | 'final';

export type RankingRound = {
  set: RankingSet;
  /** Order in which the items are shown (indexes into set.items). */
  shown: number[];
};

export type RankingState = Reserve<RankingRound> & {
  config: RankingConfig;
  players: string[];
  rounds: RankingRound[];
  round: number;
  phase: RankingPhase;
  turn: number;
  answers: Record<string, number[]>;
  gained: Record<string, number>;
  ledger: ScoreLedger;
};

export type RankingAction = NeutralSkip | { type: 'START' } | { type: 'READY' } | { type: 'SUBMIT'; order: number[] } | { type: 'NEXT' };

export const RANKING_MIN_PLAYERS = 2;
export const PERFECT_BONUS = 2;

export function scoreOrder(order: readonly number[], size: number) {
  let hits = 0;
  for (let position = 0; position < size; position += 1) if (order[position] === position) hits += 1;
  return hits + (hits === size ? PERFECT_BONUS : 0);
}

export const rankingModule: GameModule<RankingState, RankingAction, RankingConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const categories = new Set(config.categories);
    const filtered = rankingSets.filter((set) => categories.size === 0 || categories.has(set.category));
    const pool = config.group ? groupSets : filtered.length > 0 ? filtered : rankingSets;
    const count = Math.max(1, Math.min(config.rounds, pool.length));
    const deck = plannedDeck(pool, count, random, options.excludeContentIds); const mapped = [...deck.items, ...deck.reserve].map((set) => {
      let shown = shuffleWith(set.items.map((_, index) => index), random);
      if (shown.every((value, index) => value === index)) shown = [...shown].reverse();
      return { set, shown };
    });
    return { config: { ...config, rounds: count }, players: [...players], rounds: mapped.slice(0,count), reserve: mapped.slice(count), skipped: [], round: 0, phase: 'intro', turn: 0, answers: {}, gained: {}, ledger: [] };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CONTENT': {
        if (state.phase !== 'intro') return state;
        const next = replaceContent(state.rounds, state.round, state, action.id, item => item.set.id);
        return next ? { ...state, rounds: next.items, reserve: next.reserve, skipped: next.skipped } : state;
      }
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'handoff', turn: 0, answers: {}, gained: {} } : state;
      case 'READY':
        return state.phase === 'handoff' ? { ...state, phase: 'order' } : state;
      case 'SUBMIT': {
        const player = state.players[state.turn];
        const size = state.rounds[state.round].set.items.length;
        const valid = action.order.length === size && new Set(action.order).size === size && action.order.every((value) => Number.isInteger(value) && value >= 0 && value < size);
        if (state.phase !== 'order' || !player || !valid) return state;
        const answers = { ...state.answers, [player]: [...action.order] };
        const turn = state.turn + 1;
        if (turn < state.players.length) return { ...state, answers, turn, phase: 'handoff' };
        const gained: Record<string, number> = {};
        if (state.config.group) {
          const result = groupRanking(answers);
          for (const name of state.players) {
            // One point for each pair ordered like the group. A tied pair benefits everyone equally.
            const order = answers[name];
            if (state.players.length === 2) {
              const other = answers[state.players.find(p => p !== name)!];
              gained[name] = order.reduce((sum, id, i) => sum + order.slice(i + 1).filter(next => other.indexOf(id) < other.indexOf(next)).length, 0);
              continue;
            }
            gained[name] = order.reduce((sum, id, i) =>
              sum + order.slice(i + 1).filter(next => result.totals[id] <= result.totals[next]).length, 0);
          }
        } else {
          for (const name of state.players) gained[name] = scoreOrder(answers[name] ?? [], size);
        }
        const ledger = addScores(
          state.ledger,
          state.players.filter((name) => gained[name] > 0).map((name) => ({ key: `r${state.round}:${name}`, playerId: name, points: gained[name] }))
        );
        return { ...state, answers, gained, ledger, phase: 'reveal' };
      }
      case 'NEXT': {
        if (state.phase !== 'reveal') return state;
        const round = state.round + 1;
        if (round >= state.rounds.length) return { ...state, phase: 'final' };
        return { ...state, round, phase: 'intro', turn: 0, answers: {}, gained: {} };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) =>
    (state.phase === 'handoff' || state.phase === 'order') && state.players[state.turn]
      ? { actors: [state.players[state.turn]], hiddenFrom: 'non-actors', waitText: 'Cada um monta a ordem em segredo.' }
      : undefined,
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.rounds.map((round) => round.set.id)]
};

export function rankingRanking(state: RankingState) {
  return ranking(state.ledger, state.players);
}

export function groupRanking(answers: Record<string, number[]>) {
  const votes = Object.values(answers);
  const totals = (votes[0] ?? []).map((_, id) => votes.reduce((sum, order) => sum + order.indexOf(id) + 1, 0));
  const order = totals.map((_, id) => id).sort((a, b) => totals[a] - totals[b]);
  return { totals, order };
}
