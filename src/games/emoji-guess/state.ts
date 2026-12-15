import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule } from '../engine/types';

/**
 * Shared rules for the emoji guessing games (Imagem Misteriosa, Adivinhe a Música in emoji mode).
 * Turns rotate between players, pairs or trios ("vez de Bruno", "vez da dupla Ana & Bia").
 * The turn sees the emojis (plus an opening hint, e.g. the genre) and may ask for more hints:
 * right with no extra hint = 3, after 1 hint = 2, after 2+ = 1. Missed: the others can steal for 1.
 */
export type EmojiGuessItem = {
  id: string;
  emoji: string;
  answer: string;
  /** Shown from the start (e.g. "Filme", "Gênero: Rock"). */
  opening?: string;
  /** Extra hints, revealed one by one. */
  hints: string[];
  /** Shown with the answer (e.g. the artist). */
  detail?: string;
};

export type EmojiGuessConfig = { turnsEach: number; seconds: number };
export type EmojiGuessPhase = 'guess' | 'steal' | 'answer' | 'final';
export type EmojiGuessOutcome = 'right' | 'stolen' | 'missed';

export type EmojiGuessState = {
  config: EmojiGuessConfig;
  players: string[];
  items: EmojiGuessItem[];
  index: number;
  hintsShown: number;
  phase: EmojiGuessPhase;
  startedAt?: number;
  endsAt?: number;
  outcome?: EmojiGuessOutcome;
  scorer?: string;
  gained: number;
  ledger: ScoreLedger;
};

export type EmojiGuessAction =
  | { type: 'BEGIN'; now: number }
  | { type: 'HINT' }
  | { type: 'RIGHT' }
  | { type: 'MISS' }
  | { type: 'STEAL'; player?: string }
  | { type: 'NEXT' };

export const EMOJI_GUESS_MIN_PLAYERS = 2;
export const STEAL_POINTS = 1;

export function guessPoints(hintsShown: number) {
  return Math.max(1, 3 - hintsShown);
}

export function turnOf(state: Pick<EmojiGuessState, 'players' | 'index'>) {
  return state.players[state.index % state.players.length];
}

/** Common hints from a title: number of words, then first letter. */
export function titleHints(title: string) {
  const words = title.split(/\s+/).filter(Boolean);
  return [`${words.length} palavra${words.length > 1 ? 's' : ''}`, `Começa com "${title[0]}"`];
}

function withTimer(state: EmojiGuessState, now: number): EmojiGuessState {
  return { ...state, startedAt: now, endsAt: state.config.seconds > 0 ? now + state.config.seconds * 1000 : undefined };
}

export function createEmojiGuessModule(pool: () => readonly EmojiGuessItem[]): GameModule<EmojiGuessState, EmojiGuessAction, EmojiGuessConfig> {
  return {
    createInitialState(config, players, options = {}) {
      const all = pool();
      const turnsEach = Math.max(1, Math.min(10, config.turnsEach));
      const count = Math.max(1, Math.min(players.length * turnsEach, all.length));
      return {
        config: { ...config, turnsEach },
        players: [...players],
        items: drawItems(all, count, options.random, options.excludeContentIds),
        index: 0,
        hintsShown: 0,
        phase: 'guess',
        gained: 0,
        ledger: []
      };
    },
    applyAction(state, action) {
      switch (action.type) {
        case 'BEGIN':
          return state.phase === 'guess' && state.startedAt === undefined ? withTimer(state, action.now) : state;
        case 'HINT': {
          const item = state.items[state.index];
          return state.phase === 'guess' && item && state.hintsShown < item.hints.length ? { ...state, hintsShown: state.hintsShown + 1 } : state;
        }
        case 'RIGHT': {
          if (state.phase !== 'guess') return state;
          const scorer = turnOf(state);
          const points = guessPoints(state.hintsShown);
          const ledger = addScore(state.ledger, { key: `i${state.index}`, playerId: scorer, points });
          return { ...state, phase: 'answer', outcome: 'right', scorer, gained: points, ledger, endsAt: undefined };
        }
        case 'MISS':
          if (state.phase !== 'guess') return state;
          return state.players.length > 1 ? { ...state, phase: 'steal', endsAt: undefined } : { ...state, phase: 'answer', outcome: 'missed', gained: 0, endsAt: undefined };
        case 'STEAL': {
          if (state.phase !== 'steal') return state;
          const player = action.player;
          if (!player || player === turnOf(state) || !state.players.includes(player)) return { ...state, phase: 'answer', outcome: 'missed', scorer: undefined, gained: 0 };
          const ledger = addScore(state.ledger, { key: `i${state.index}`, playerId: player, points: STEAL_POINTS });
          return { ...state, phase: 'answer', outcome: 'stolen', scorer: player, gained: STEAL_POINTS, ledger };
        }
        case 'NEXT': {
          if (state.phase !== 'answer') return state;
          const index = state.index + 1;
          if (index >= state.items.length) return { ...state, phase: 'final' };
          return { ...state, index, hintsShown: 0, phase: 'guess', outcome: undefined, scorer: undefined, gained: 0, startedAt: undefined, endsAt: undefined };
        }
        default:
          return state;
      }
    },
    isFinished: (state) => state.phase === 'final',
    usedContentIds: (state) => state.items.map((item) => item.id)
  };
}

export function emojiGuessRanking(state: EmojiGuessState) {
  return ranking(state.ledger, state.players);
}
