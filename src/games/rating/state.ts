import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { topicsForCategories, type RatingCategoryId, type RatingTopic } from './content';
import { interleaveTeams, teamName, validTeams } from '../engine/teams';

/**
 * "Jogo da Nota" rules.
 * media: everyone grades 0-10 in secret; within 1 point of the group average scores 1, the closest scores +1.
 * amigo: one player (rotating) grades in secret, the others guess that grade; exact = 3 points, 1 off = 1 point.
 * dupla: everyone grades in secret; a pair that gave the same grade scores 3, 1 apart scores 1 (points to the pair).
 */
export type RatingMode = 'media' | 'amigo' | 'dupla';
export type RatingConfig = { rounds: number; mode: RatingMode; categories: RatingCategoryId[]; teams?: string[][] };
export type RatingPhase = 'intro' | 'handoff' | 'rate' | 'reveal' | 'final';

export type RatingRoundResult = {
  topic: RatingTopic;
  grades: Record<string, number>;
  average: number;
  target?: string;
  gained: Record<string, number>;
};

export type RatingState = Reserve<RatingTopic> & {
  config: RatingConfig;
  players: string[];
  topics: RatingTopic[];
  round: number;
  phase: RatingPhase;
  /** Order of players who grade this round (target first in "amigo"). */
  order: string[];
  turn: number;
  grades: Record<string, number>;
  history: RatingRoundResult[];
  ledger: ScoreLedger;
};

export type RatingAction = NeutralSkip | { type: 'START' } | { type: 'READY' } | { type: 'GRADE'; value: number } | { type: 'NEXT' };

export const RATING_MIN_PLAYERS = 3;

/** Points for a pair from the spread of its grades (trio: highest minus lowest). */
export function pairGradePoints(grades: readonly number[]) {
  if (grades.length < 2) return 0;
  const spread = Math.max(...grades) - Math.min(...grades);
  return spread === 0 ? 3 : spread === 1 ? 1 : 0;
}

export function ratingScoreIds(state: Pick<RatingState, 'config' | 'players'>) {
  return state.config.mode === 'dupla' && state.config.teams ? state.config.teams.map(teamName) : state.players;
}

export function roundTarget(state: Pick<RatingState, 'config' | 'players' | 'round'>) {
  return state.config.mode === 'amigo' ? state.players[state.round % state.players.length] : undefined;
}

function roundOrder(state: Pick<RatingState, 'config' | 'players' | 'round'>) {
  if (state.config.mode === 'dupla' && state.config.teams) return interleaveTeams(state.config.teams);
  const target = roundTarget(state);
  return target ? [target, ...state.players.filter((player) => player !== target)] : [...state.players];
}

export function currentGrader(state: RatingState) {
  return state.order[state.turn];
}

function scoreRound(state: RatingState): RatingRoundResult {
  const topic = state.topics[state.round];
  const values = Object.values(state.grades);
  const average = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  const gained: Record<string, number> = {};
  const target = roundTarget(state);

  if (state.config.mode === 'dupla' && state.config.teams) {
    for (const team of state.config.teams) {
      const points = pairGradePoints(team.map((member) => state.grades[member]).filter((value) => value !== undefined));
      if (points) gained[teamName(team)] = points;
    }
  } else if (target) {
    const real = state.grades[target];
    for (const player of state.players) {
      if (player === target) continue;
      const distance = Math.abs((state.grades[player] ?? 0) - real);
      const points = distance === 0 ? 3 : distance === 1 ? 1 : 0;
      if (points) gained[player] = points;
    }
  } else {
    const distances = state.players.map((player) => ({ player, distance: Math.abs((state.grades[player] ?? 0) - average) }));
    const best = Math.min(...distances.map((item) => item.distance));
    for (const { player, distance } of distances) {
      let points = distance <= 1 ? 1 : 0;
      if (distance === best) points += 1;
      if (points) gained[player] = points;
    }
  }
  return { topic, grades: { ...state.grades }, average: Math.round(average * 10) / 10, target, gained };
}

export const ratingModule: GameModule<RatingState, RatingAction, RatingConfig> = {
  createInitialState(config, players, options = {}) {
    const pool = topicsForCategories(config.categories);
    const rounds = Math.max(1, Math.min(config.rounds, pool.length));
    const teams = config.mode === 'dupla' ? validTeams(config.teams, players) : undefined;
    const mode: RatingMode = config.mode === 'dupla' && !teams ? 'media' : config.mode;
    const base = { config: { ...config, mode, rounds, teams }, players: [...players], round: 0 };
    const deck = plannedDeck(pool, rounds, options.random, options.excludeContentIds);
    return {
      ...base,
      topics: deck.items, reserve: deck.reserve, skipped: deck.skipped,
      phase: 'intro',
      order: roundOrder(base),
      turn: 0,
      grades: {},
      history: [],
      ledger: []
    };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CONTENT': {
        if (!(state.phase === 'intro')) return state;
        const next = replaceContent(state.topics, state.round, state, action.id, item => item.id);
        return next ? { ...state, topics: next.items, reserve: next.reserve, skipped: next.skipped } : state;
      }
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'handoff', turn: 0, grades: {} } : state;
      case 'READY':
        return state.phase === 'handoff' ? { ...state, phase: 'rate' } : state;
      case 'GRADE': {
        const grader = currentGrader(state);
        if (state.phase !== 'rate' || !grader || !Number.isInteger(action.value) || action.value < 0 || action.value > 10) return state;
        const grades = { ...state.grades, [grader]: action.value };
        const turn = state.turn + 1;
        if (turn < state.order.length) return { ...state, grades, turn, phase: 'handoff' };
        const graded = { ...state, grades };
        const result = scoreRound(graded);
        const ledger = addScores(
          state.ledger,
          Object.entries(result.gained).map(([player, points]) => ({ key: `r${state.round}:${player}`, playerId: player, points }))
        );
        return { ...graded, phase: 'reveal', history: [...state.history, result], ledger };
      }
      case 'NEXT': {
        if (state.phase !== 'reveal') return state;
        const round = state.round + 1;
        if (round >= state.topics.length) return { ...state, phase: 'final' };
        const next = { ...state, round };
        return { ...next, phase: 'intro', order: roundOrder(next), turn: 0, grades: {} };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) =>
    (state.phase === 'handoff' || state.phase === 'rate') && currentGrader(state)
      ? { actors: [currentGrader(state)], hiddenFrom: 'non-actors', waitText: 'A nota é secreta.' }
      : undefined,
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.topics.map((topic) => topic.id)]
};

export function ratingRanking(state: RatingState) {
  return ranking(state.ledger, ratingScoreIds(state));
}
