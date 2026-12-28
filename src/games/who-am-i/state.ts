import { phraseCutBank } from '../../data/wordBank';
import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { shuffleWith, type GameModule } from '../engine/types';
import { findTeam, interleaveTeams, teamName, validTeams } from '../engine/teams';

/**
 * "Quem Sou Eu?": the player of the turn holds the phone on the forehead (screen to the group)
 * and asks yes/no questions. The group counts questions and marks the guess.
 * Guessed with up to 10 questions = 3 points, up to 20 = 2, more = 1. Gave up or time out = 0.
 *
 * Pairs mode: only the partner answers the questions, and the points go to the pair.
 */
export const whoAmICategories = ['Personagem', 'Famoso', 'Animal', 'Profissão', 'Objeto'] as const;
export type WhoAmICategory = (typeof whoAmICategories)[number];

export type WhoAmIConfig = { seconds: number; turnsPerPlayer: number; categories: WhoAmICategory[]; teams?: string[][] };
export type WhoAmIIdentity = { id: string; name: string; category: WhoAmICategory };
export type WhoAmIPhase = 'intro' | 'playing' | 'summary' | 'final';
export type WhoAmIOutcome = 'guessed' | 'gave-up' | 'timeout';

export type WhoAmIState = Reserve<WhoAmIIdentity> & {
  config: WhoAmIConfig;
  players: string[];
  turn: number;
  totalTurns: number;
  phase: WhoAmIPhase;
  identities: WhoAmIIdentity[];
  skipped?: string[];
  questions: number;
  guesses?: { playerId: string; value: number }[];
  endsAt?: number;
  outcome?: WhoAmIOutcome;
  ledger: ScoreLedger;
};

export type WhoAmIAction = { type: "SKIP"; now: number; id: string } | { type: 'START'; now: number } | { type: 'QUESTION' } | { type: 'UNDO_QUESTION' } | { type: 'FINISH'; outcome: WhoAmIOutcome } | { type: 'NEXT' };

export const WHO_AM_I_MIN_PLAYERS = 3;

export const whoAmIIdentities: WhoAmIIdentity[] = phraseCutBank
  .filter((group: { category: string }) => (whoAmICategories as readonly string[]).includes(group.category))
  .flatMap((group: { category: string; words: string[] }) =>
    group.words.map((name: string, index: number) => ({ id: `${group.category}-${index}`, name, category: group.category as WhoAmICategory }))
  );

export function guessPoints(questions: number) {
  if (questions <= 10) return 3;
  if (questions <= 20) return 2;
  return 1;
}

export function turnPlayer(state: Pick<WhoAmIState, 'players' | 'turn'>) {
  return state.players[state.turn % state.players.length];
}

/** Pairs mode: the partner(s) who answer for the player of the turn. */
export function turnPartners(state: Pick<WhoAmIState, 'config' | 'players' | 'turn'>) {
  const player = turnPlayer(state);
  const team = state.config.teams ? findTeam(state.config.teams, player) : undefined;
  return team ? team.filter((member) => member !== player) : [];
}

function scoreId(state: Pick<WhoAmIState, 'config'>, player: string) {
  const team = state.config.teams ? findTeam(state.config.teams, player) : undefined;
  return team ? teamName(team) : player;
}

export function currentIdentity(state: WhoAmIState) {
  return state.identities[state.turn % state.identities.length];
}

export const whoAmIModule: GameModule<WhoAmIState, WhoAmIAction, WhoAmIConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const allowed = new Set<string>(config.categories.length > 0 ? config.categories : whoAmICategories);
    const pool = whoAmIIdentities.filter((identity) => allowed.has(identity.category));

    const teams = validTeams(config.teams, players);
    const order = teams ? interleaveTeams(teams) : [...players];
    const totalTurns = order.length * Math.max(1, Math.min(5, config.turnsPerPlayer));
    const deck = plannedDeck(pool, Math.min(totalTurns, pool.length), random, options.excludeContentIds);
    const identities = Array.from({length: totalTurns}, (_, i) => deck.items[i % deck.items.length]);
    return { config: { ...config, teams }, players: order, turn: 0, totalTurns, phase: 'intro', identities, reserve: deck.reserve, skipped: [], questions: 0, ledger: [] };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'playing', questions: 0, outcome: undefined, endsAt: action.now + state.config.seconds * 1000 } : state;
      case 'SKIP': {
        if (state.phase !== 'playing' || state.questions || action.now >= (state.endsAt ?? Infinity)) return state;
        const next = replaceContent(state.identities, state.turn, state, action.id, identity => identity.id);

        return next ? { ...state, identities: next.items, reserve: next.reserve, skipped: next.skipped, endsAt: action.now + state.config.seconds * 1000 } : state;
      }
      case 'QUESTION':
        return state.phase === 'playing' ? { ...state, questions: state.questions + 1 } : state;
      case 'UNDO_QUESTION':
        return state.phase === 'playing' ? { ...state, questions: Math.max(0, state.questions - 1) } : state;
      case 'FINISH': {
        if (state.phase !== 'playing') return state;
        const ledger =
          action.outcome === 'guessed'
            ? addScore(state.ledger, { key: `t${state.turn}`, playerId: scoreId(state, turnPlayer(state)), points: guessPoints(state.questions) })
            : state.ledger;
        return { ...state, phase: 'summary', outcome: action.outcome, endsAt: undefined, ledger, guesses: action.outcome === 'guessed' ? [...(state.guesses ?? []), { playerId: scoreId(state, turnPlayer(state)), value: state.questions }] : state.guesses };
      }
      case 'NEXT': {
        if (state.phase !== 'summary') return state;
        const turn = state.turn + 1;
        if (turn >= state.totalTurns) return { ...state, phase: 'final' };
        return { ...state, turn, phase: 'intro', questions: 0, outcome: undefined };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) => {
    const player = turnPlayer(state);
    if (state.phase === 'intro') return { actors: [player] };
    if (state.phase !== 'playing') return undefined;
    const partners = turnPartners(state);
    const judges = partners.length > 0 ? partners : state.players.filter((other) => other !== player);
    return { actors: judges, hiddenFrom: [player], waitTitle: 'Você é o mistério!', waitText: 'Faça perguntas de sim ou não em voz alta. O grupo vê quem você é e marca as perguntas.' };
  },
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.identities.slice(0, state.turn + 1).map((identity) => identity.id)]
};

export function whoAmIRanking(state: WhoAmIState) {
  return ranking(state.ledger, state.config.teams ? state.config.teams.map(teamName) : state.players);
}
