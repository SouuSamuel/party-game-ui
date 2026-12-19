import { addScores, ranking, scoreTotals, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { buildStats, charactersFor, type BuildCharacter, type BuildStatId, type BuildUniverse } from './content';

/**
 * "Monte o Personagem" rules, as pure functions.
 * On each turn the roulette draws a character and the team picks which empty attribute it fills
 * (Força, Habilidade, QI, Velocidade, Durabilidade). No changes afterwards. When every team has the
 * five attributes, each one scores the character's rating in that attribute; highest total wins.
 * A team can be one player (Solo) or 2, 3 or 4 players who take turns deciding.
 */
export type BuildTeamSize = 1 | 2 | 3 | 4;

export type BuildConfig = {
  universe: BuildUniverse;
  /** Re-spins each team can use in the whole match (0 to 2). */
  rerolls: number;
  /** Members of each team, in turn order. Solo: one player per team. */
  teams: string[][];
};

export type BuildPhase = 'spin' | 'place' | 'reveal' | 'final';

export type BuildSlots = Partial<Record<BuildStatId, BuildCharacter>>;

export type BuildState = {
  config: BuildConfig;
  /** Participants (team names, or player names in Solo). */
  players: string[];
  deck: BuildCharacter[];
  deckIndex: number;
  /** Overall turn counter: team = players[turn % players.length]. */
  turn: number;
  phase: BuildPhase;
  current?: BuildCharacter;
  builds: Record<string, BuildSlots>;
  rerollsLeft: Record<string, number>;
  /** Teams in reveal order (lowest total first, so the winner comes last). */
  revealOrder: string[];
  revealIndex: number;
  ledger: ScoreLedger;
};

export type BuildAction = { type: 'SPIN' } | { type: 'PLACE'; stat: BuildStatId } | { type: 'REROLL' } | { type: 'NEXT' };

export const BUILD_MIN_PLAYERS = 1;
export const BUILD_MAX_PLAYERS = 12;
export const BUILD_REROLL_OPTIONS = [0, 1, 2] as const;
export const BUILD_SLOT_COUNT = buildStats.length;
export const BUILD_MAX_TOTAL = BUILD_SLOT_COUNT * 10;

export function currentTeam(state: BuildState) {
  return state.players[state.turn % Math.max(1, state.players.length)];
}

/** Which team member decides this turn (members take turns, one attribute each). */
export function currentChooser(state: BuildState) {
  const teamIndex = state.turn % Math.max(1, state.players.length);
  const members = state.config.teams[teamIndex] ?? [];
  const round = Math.floor(state.turn / Math.max(1, state.players.length));
  return members[round % Math.max(1, members.length)] ?? currentTeam(state);
}

export function currentRound(state: BuildState) {
  return Math.floor(state.turn / Math.max(1, state.players.length));
}

export function emptySlots(slots: BuildSlots | undefined): BuildStatId[] {
  return buildStats.map((stat) => stat.id).filter((id) => !slots?.[id]);
}

export function buildTotal(slots: BuildSlots | undefined) {
  return buildStats.reduce((sum, stat) => sum + (slots?.[stat.id]?.stats[stat.id] ?? 0), 0);
}

/** 50 out of 50: every attribute got a character rated 10 in it. */
export function isPerfectBuild(slots: BuildSlots | undefined) {
  return buildTotal(slots) === BUILD_MAX_TOTAL;
}

function draw(state: BuildState): BuildState {
  const index = state.deckIndex % Math.max(1, state.deck.length);
  return { ...state, current: state.deck[index], deckIndex: state.deckIndex + 1 };
}

function closeBuilding(state: BuildState): BuildState {
  const ledger = addScores(
    state.ledger,
    state.players.flatMap((team) =>
      buildStats.map((stat) => ({ key: `${team}:${stat.id}`, playerId: team, points: state.builds[team]?.[stat.id]?.stats[stat.id] ?? 0 }))
    )
  );
  const totals = scoreTotals(ledger, state.players);
  const revealOrder = state.players
    .map((team, index) => ({ team, index }))
    .sort((a, b) => totals[a.team] - totals[b.team] || b.index - a.index)
    .map((row) => row.team);
  return { ...state, ledger, revealOrder, revealIndex: 0, current: undefined, phase: 'reveal' };
}

export const buildHeroModule: GameModule<BuildState, BuildAction, BuildConfig> = {
  createInitialState(config, players, options = {}) {
    const pool = charactersFor(config.universe);
    const rerolls = Math.max(0, Math.min(2, Math.round(config.rerolls) || 0));
    const teams = config.teams.length === players.length ? config.teams.map((team) => [...team]) : players.map((player) => [player]);
    return {
      config: { ...config, rerolls, teams },
      players: [...players],
      deck: drawItems(pool, pool.length, options.random, options.excludeContentIds),
      deckIndex: 0,
      turn: 0,
      phase: 'spin',
      builds: Object.fromEntries(players.map((player) => [player, {}])),
      rerollsLeft: Object.fromEntries(players.map((player) => [player, rerolls])),
      revealOrder: [],
      revealIndex: 0,
      ledger: []
    };
  },

  applyAction(state, action) {
    switch (action.type) {
      case 'SPIN':
        return state.phase === 'spin' && state.players.length > 0 ? { ...draw(state), phase: 'place' } : state;
      case 'REROLL': {
        const team = currentTeam(state);
        if (state.phase !== 'place' || (state.rerollsLeft[team] ?? 0) <= 0) return state;
        return draw({ ...state, rerollsLeft: { ...state.rerollsLeft, [team]: state.rerollsLeft[team] - 1 } });
      }
      case 'PLACE': {
        const team = currentTeam(state);
        const slots = state.builds[team] ?? {};
        if (state.phase !== 'place' || !state.current || slots[action.stat] || !buildStats.some((stat) => stat.id === action.stat)) return state;
        const builds = { ...state.builds, [team]: { ...slots, [action.stat]: state.current } };
        const turn = state.turn + 1;
        const placed = { ...state, builds, turn, current: undefined };
        if (turn >= state.players.length * BUILD_SLOT_COUNT) return closeBuilding(placed);
        return { ...placed, phase: 'spin' };
      }
      case 'NEXT':
        if (state.phase !== 'reveal') return state;
        if (state.revealIndex + 1 >= state.revealOrder.length) return { ...state, phase: 'final' };
        return { ...state, revealIndex: state.revealIndex + 1 };
      default:
        return state;
    }
  },

  turn(state) {
    if (state.phase === 'spin' || state.phase === 'place') return { actors: [currentTeam(state)], waitText: 'A roleta é da vez dele. Torça para vir alguém fraco!' };
    return undefined;
  },

  isFinished(state) {
    return state.phase === 'final';
  },

  usedContentIds(state) {
    return state.deck.slice(0, state.deckIndex).map((character) => character.id);
  }
};

export function finalRanking(state: BuildState) {
  return ranking(state.ledger, state.players);
}

export function revealedTeam(state: BuildState) {
  return state.revealOrder[state.revealIndex];
}
