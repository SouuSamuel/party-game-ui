import { addScores, ranking, scoreTotals, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';
import { buildStats, charactersFor, type BuildCharacter, type BuildStatId, type BuildUniverse } from './content';

/**
 * "Monte o Personagem" rules, as pure functions.
 * On each turn the roulette draws a character and the team picks which empty attribute it fills
 * (Força, Habilidade, QI, Velocidade, Durabilidade). No changes afterwards. When every team has the
 * five attributes, each one scores the character's rating in that attribute; highest total wins.
 * A team can be one player (Solo) or 2, 3 or 4 players who take turns deciding.
 *
 * On one phone the teams alternate turns. Online (`together`) every team spins and places at its own
 * pace, all at the same time, and the match ends when the last one fills its five attributes.
 */
export type BuildTeamSize = 1 | 2 | 3 | 4;

export type BuildConfig = {
  universe: BuildUniverse;
  /** Re-spins each team can use in the whole match (0 to 2). */
  rerolls: number;
  /** Members of each team, in turn order. Solo: one player per team. */
  teams: string[][];
  /** Online: every team plays at the same time instead of taking turns. */
  together?: boolean;
};

export type BuildPhase = 'together' | 'spin' | 'place' | 'reveal' | 'final';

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
  /** Together: the character each team has drawn and not placed yet. */
  hands: Record<string, BuildCharacter | null>;
  /** Together: grows with every move of that team. Moves carry the step they saw, so a repeated tap does nothing. */
  steps: Record<string, number>;
};

/** Moves of one team while everyone plays at the same time. */
export type BuildTeamMove = { type: 'SPIN' } | { type: 'REROLL' } | { type: 'PLACE'; stat: BuildStatId } | { type: 'AUTOFILL' };

export type BuildAction = { type: 'TEAM'; team: string; step: number; move: BuildTeamMove } | { type: 'SPIN' } | { type: 'PLACE'; stat: BuildStatId } | { type: 'REROLL' } | { type: 'NEXT' };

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

export function isBuildComplete(slots: BuildSlots | undefined) {
  return emptySlots(slots).length === 0;
}

/** Together: the member who decides the team's next attribute (they alternate). */
export function teamChooser(state: BuildState, team: string) {
  const members = state.config.teams[state.players.indexOf(team)] ?? [];
  const filled = BUILD_SLOT_COUNT - emptySlots(state.builds[team]).length;
  return members[filled % Math.max(1, members.length)] ?? team;
}

/** The team a player belongs to, or undefined for someone who is only watching. */
export function teamOf(state: BuildState, player: string): string | undefined {
  return state.players[state.config.teams.findIndex((members) => members.includes(player))];
}

export type BuildDuel = {
  a: string;
  b: string;
  pointsA: number;
  pointsB: number;
  /** Attributes where each side had the higher rating. */
  statsA: number;
  statsB: number;
  /** Who made more points; undefined on a tie. */
  winner?: string;
};

export function buildDuel(state: BuildState, a: string, b: string): BuildDuel {
  const rate = (team: string, id: BuildStatId) => state.builds[team]?.[id]?.stats[id] ?? 0;
  const pointsA = buildTotal(state.builds[a]);
  const pointsB = buildTotal(state.builds[b]);
  return {
    a,
    b,
    pointsA,
    pointsB,
    statsA: buildStats.filter((stat) => rate(a, stat.id) > rate(b, stat.id)).length,
    statsB: buildStats.filter((stat) => rate(b, stat.id) > rate(a, stat.id)).length,
    winner: pointsA === pointsB ? undefined : pointsA > pointsB ? a : b
  };
}

/** Every pair of teams, best placed first. With `only`, just that team's duels. */
export function buildDuels(state: BuildState, only?: string): BuildDuel[] {
  const order = finalRanking(state).map((row) => row.playerId);
  if (only) return order.filter((team) => team !== only).map((team) => buildDuel(state, only, team));
  return order.flatMap((a, index) => order.slice(index + 1).map((b) => buildDuel(state, a, b)));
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
  // Together the confrontation plays on each phone, so there is no shared reveal step.
  return { ...state, ledger, revealOrder, revealIndex: 0, current: undefined, phase: state.config.together ? 'final' : 'reveal' };
}

function drawFor(state: BuildState, team: string): BuildState {
  const { current, ...drawn } = draw(state);
  return { ...drawn, hands: { ...state.hands, [team]: current ?? null } };
}

function placeFor(state: BuildState, team: string, stat: BuildStatId): BuildState {
  const hand = state.hands[team];
  if (!hand) return state;
  return { ...state, builds: { ...state.builds, [team]: { ...state.builds[team], [stat]: hand } }, hands: { ...state.hands, [team]: null } };
}

function moveTeam(state: BuildState, team: string, move: BuildTeamMove): BuildState {
  const free = emptySlots(state.builds[team]);
  switch (move.type) {
    case 'SPIN':
      return state.hands[team] ? state : drawFor(state, team);
    case 'REROLL': {
      const left = state.rerollsLeft[team] ?? 0;
      if (!state.hands[team] || left <= 0) return state;
      return drawFor({ ...state, rerollsLeft: { ...state.rerollsLeft, [team]: left - 1 } }, team);
    }
    case 'PLACE':
      return free.includes(move.stat) ? placeFor(state, team, move.stat) : state;
    case 'AUTOFILL':
      // For a team that left: draws keep coming and go to the attributes in order.
      return free.reduce((current, stat) => placeFor(current.hands[team] ? current : drawFor(current, team), team, stat), state);
    default:
      return state;
  }
}

function applyTeamMove(state: BuildState, team: string, step: number, move: BuildTeamMove): BuildState {
  if (state.phase !== 'together' || !state.players.includes(team) || state.steps[team] !== step || isBuildComplete(state.builds[team])) return state;
  const moved = moveTeam(state, team, move);
  if (moved === state) return state;
  const next = { ...moved, steps: { ...state.steps, [team]: step + 1 } };
  return next.players.every((name) => isBuildComplete(next.builds[name])) ? closeBuilding(next) : next;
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
      phase: config.together ? 'together' : 'spin',
      builds: Object.fromEntries(players.map((player) => [player, {}])),
      rerollsLeft: Object.fromEntries(players.map((player) => [player, rerolls])),
      revealOrder: [],
      revealIndex: 0,
      ledger: [],
      hands: Object.fromEntries(players.map((player) => [player, null])),
      steps: Object.fromEntries(players.map((player) => [player, 0]))
    };
  },

  applyAction(state, action) {
    switch (action.type) {
      case 'TEAM':
        return applyTeamMove(state, action.team, action.step, action.move);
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

  isParallel(action) {
    return action.type === 'TEAM';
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
