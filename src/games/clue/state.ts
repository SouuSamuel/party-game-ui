import { phraseCutBank } from '../../data/wordBank';
import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { shuffleWith, type GameModule } from '../engine/types';
import { tabooCards } from './taboo';

/**
 * "Mega Resenha": teams take turns; one player explains words to their team against the clock.
 * Modes: livre (just don't say the word), proibida (forbidden words on the card), cinco (at most five words of hint).
 * Correct = +1 for the team. Skip = 0 (or -1 with the penalty on). Said a forbidden word = -1.
 */
export type ClueMode = 'livre' | 'proibida' | 'cinco';
export type ClueConfig = { mode: ClueMode; teams: number; seconds: number; turnsPerTeam: number; skipPenalty: boolean };
export type ClueCard = { id: string; word: string; category?: string; forbidden?: string[] };
export type CluePhase = 'intro' | 'playing' | 'summary' | 'final';
export type ClueResult = 'correct' | 'skip' | 'taboo';

export type ClueState = {
  config: ClueConfig;
  teams: Array<{ name: string; members: string[] }>;
  turn: number;
  totalTurns: number;
  phase: CluePhase;
  deck: ClueCard[];
  cardIndex: number;
  endsAt?: number;
  turnLog: Array<{ word: string; result: ClueResult }>;
  ledger: ScoreLedger;
};

export type ClueAction = { type: 'START'; now: number } | { type: 'MARK'; result: ClueResult } | { type: 'END' } | { type: 'NEXT' };

export const CLUE_MIN_PLAYERS = 4;
export const TEAM_NAMES = ['Time 1', 'Time 2', 'Time 3', 'Time 4'];

export const clueWordCards: ClueCard[] = phraseCutBank.flatMap((group: { category: string; words: string[] }) =>
  group.words.map((word: string, index: number) => ({ id: `w-${group.category}-${index}`, word, category: group.category }))
);

export const clueTabooCards: ClueCard[] = tabooCards.map(([word, forbidden], index) => ({ id: `t-${index + 1}`, word, forbidden: [...forbidden] }));

export function buildTeams(players: readonly string[], count: number) {
  const size = Math.max(2, Math.min(count, Math.floor(players.length / 2), TEAM_NAMES.length));
  const teams = Array.from({ length: size }, (_, index) => ({ name: TEAM_NAMES[index], members: [] as string[] }));
  players.forEach((player, index) => teams[index % size].members.push(player));
  return teams;
}

export function turnTeam(state: Pick<ClueState, 'teams' | 'turn'>) {
  return state.teams[state.turn % state.teams.length];
}

export function turnExplainer(state: Pick<ClueState, 'teams' | 'turn'>) {
  const team = turnTeam(state);
  const round = Math.floor(state.turn / state.teams.length);
  return team.members[round % team.members.length];
}

export function currentCard(state: ClueState) {
  return state.deck[state.cardIndex % state.deck.length];
}

function points(result: ClueResult, skipPenalty: boolean) {
  if (result === 'correct') return 1;
  if (result === 'taboo') return -1;
  return skipPenalty ? -1 : 0;
}

export const clueModule: GameModule<ClueState, ClueAction, ClueConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const teams = buildTeams(shuffleWith(players, random), config.teams);
    const cards = config.mode === 'proibida' ? clueTabooCards : clueWordCards;
    const used = new Set(options.excludeContentIds ?? []);
    const fresh = shuffleWith(cards.filter((card) => !used.has(card.id)), random);
    const deck = fresh.length >= 20 ? fresh : shuffleWith(cards, random);
    const turnsPerTeam = Math.max(1, Math.min(10, config.turnsPerTeam));
    return {
      config: { ...config, teams: teams.length, turnsPerTeam },
      teams,
      turn: 0,
      totalTurns: teams.length * turnsPerTeam,
      phase: 'intro',
      deck,
      cardIndex: 0,
      turnLog: [],
      ledger: []
    };
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'START':
        return state.phase === 'intro' ? { ...state, phase: 'playing', endsAt: action.now + state.config.seconds * 1000, turnLog: [] } : state;
      case 'MARK': {
        if (state.phase !== 'playing') return state;
        const card = currentCard(state);
        const value = points(action.result, state.config.skipPenalty);
        const ledger = value === 0 ? state.ledger : addScore(state.ledger, { key: `t${state.turn}:c${state.cardIndex}`, playerId: turnTeam(state).name, points: value });
        return { ...state, ledger, cardIndex: state.cardIndex + 1, turnLog: [...state.turnLog, { word: card.word, result: action.result }] };
      }
      case 'END':
        return state.phase === 'playing' ? { ...state, phase: 'summary', endsAt: undefined } : state;
      case 'NEXT': {
        if (state.phase !== 'summary') return state;
        const turn = state.turn + 1;
        if (turn >= state.totalTurns) return { ...state, phase: 'final' };
        return { ...state, turn, phase: 'intro', turnLog: [] };
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  turn: (state) => {
    if (state.phase !== 'intro' && state.phase !== 'playing') return undefined;
    const explainer = turnExplainer(state);
    if (state.phase === 'intro') return { actors: [explainer] };
    const guessers = turnTeam(state).members.filter((member) => member !== explainer);
    return { actors: [explainer], hiddenFrom: guessers, waitTitle: 'Adivinhe!', waitText: `${explainer} está explicando a palavra para o seu time.` };
  },
  usedContentIds: (state) => state.deck.slice(0, state.cardIndex).map((card) => card.id)
};

export function turnPoints(state: ClueState) {
  return state.turnLog.reduce((sum, entry) => sum + points(entry.result, state.config.skipPenalty), 0);
}

export function clueRanking(state: ClueState) {
  return ranking(state.ledger, state.teams.map((team) => team.name));
}
