import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { isInUnit, type GameModule } from '../engine/types';
import { isRightTitle } from './answer';

/**
 * Shared rules for the emoji guessing games (Imagem Misteriosa, Adivinhe a Música in emoji mode).
 * Turns rotate between players, pairs or trios ("vez de Bruno", "vez da dupla Ana & Bia").
 * The turn sees the emojis (plus an opening hint, e.g. the genre) and may ask for more hints:
 * right with no extra hint = 3, after 1 hint = 2, after 2+ = 1. Missed: the others can steal for 1.
 * Typed mode: the app checks the guesses. The turn tries as often as it wants; each rival steals with one try.
 */
export type EmojiGuessItem = {
  id: string;
  emoji: string;
  answer: string;
  /** Other names accepted when the guess is typed. */
  accept?: readonly string[];
  /** Shown from the start (e.g. "Filme", "Gênero: Rock"). */
  opening?: string;
  /** Extra hints, revealed one by one. */
  hints: string[];
  /** Shown with the answer (e.g. the artist). */
  detail?: string;
};

/** typed = the app checks what was written; spoken = said out loud, the group checks. */
export type EmojiGuessMode = 'typed' | 'spoken';
export type EmojiGuessConfig = { filters?: string[]; turnsEach: number; seconds: number; mode?: EmojiGuessMode; host?: string };
export type WrongGuess = { player: string; text: string };
export type EmojiGuessPhase = 'guess' | 'steal' | 'answer' | 'final';
export type EmojiGuessOutcome = 'right' | 'stolen' | 'missed';

export type EmojiGuessState = Reserve<EmojiGuessItem> & {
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
  /** Typed mode: wrong guesses of this turn, oldest first. */
  wrong?: WrongGuess[];
  /** Incorrect spoken guesses do not end a turn, but prevent replacing its content. */
  spokenMisses?: number;
  gained: number;
  ledger: ScoreLedger;
};

export type EmojiGuessAction = NeutralSkip
  | { type: 'BEGIN'; now: number }
  | { type: 'HINT' }
  | { type: 'RIGHT' }
  | { type: 'SPOKEN_WRONG'; id: string }
  | { type: 'MISS' }
  /** Typed guess. While stealing, `player` says who is trying. */
  | { type: 'GUESS'; text: string; player?: string }
  | { type: 'STEAL'; player?: string }
  | { type: 'NEXT' };

export const EMOJI_GUESS_MIN_PLAYERS = 2;

/** A named presenter officiates only; previous spoken matches without a presenter remain playable. */
export function emojiPresenter(config: EmojiGuessConfig) {
  return config.mode === 'spoken' ? config.host : undefined;
}

export function isEmojiPresenter(config: EmojiGuessConfig, seatName?: string) {
  const host = emojiPresenter(config);
  return !host || seatName === undefined || seatName === host;
}
export const STEAL_POINTS = 1;

export function guessPoints(hintsShown: number) {
  return Math.max(1, 3 - hintsShown);
}

export function turnOf(state: Pick<EmojiGuessState, 'players' | 'index'>) {
  return state.players[state.index % state.players.length];
}

/** Who can still steal: everyone but the turn and, when typing, whoever already tried. */
export function stealersLeft(state: Pick<EmojiGuessState, 'players' | 'index' | 'wrong'>) {
  const owner = turnOf(state);
  return state.players.filter((player) => player !== owner && !state.wrong?.some((guess) => guess.player === player));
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
  const module: GameModule<EmojiGuessState, EmojiGuessAction, EmojiGuessConfig> = {
    createInitialState(config, units, options = {}) {
      const host = emojiPresenter(config);
      // UI passes only eligible units. Defensively exclude a separate presenter if the full roster is supplied.
      if (host && units.some(unit => unit !== host && isInUnit(unit, host))) throw new Error("O apresentador não pode fazer parte de uma equipe.");
      const players = units.filter(unit => unit !== host);
      if (host && players.length < EMOJI_GUESS_MIN_PLAYERS) throw new Error("São necessários dois jogadores ou equipes além do apresentador.");
      const available = pool();
      const filter = config.filters;
      const all = filter?.length ? available.filter(item => filter.includes(item.opening ?? '')) : available;
      if (filter?.length && all.length < players.length) throw new Error('Selecione mais temas para todos jogarem.');
      const turnsEach = Math.max(1, Math.min(10, config.turnsEach));
      const count = Math.max(1, Math.min(players.length * turnsEach, Math.floor(all.length / players.length) * players.length));
    const deck = plannedDeck(all, count, options.random, options.excludeContentIds);
      return {
        config: { ...config, turnsEach },
        players: [...players],
        items: deck.items, reserve: deck.reserve, skipped: deck.skipped,
        index: 0,
        hintsShown: 0,
        phase: 'guess',
        gained: 0,
        ledger: []
      };
    },
    applyAction(state, action) {
      switch (action.type) {
      case 'SKIP_CONTENT': {
        if (!(state.phase === 'guess' && state.startedAt !== undefined && state.hintsShown === 0 && !state.wrong?.length && !state.spokenMisses)) return state;
        const next = replaceContent(state.items, state.index, state, action.id, item => item.id);
        return next ? { ...state, items: next.items, reserve: next.reserve, skipped: next.skipped, startedAt: undefined, endsAt: undefined } : state;
      }
        case 'BEGIN':
          return state.phase === 'guess' && state.startedAt === undefined ? withTimer(state, action.now) : state;
        case 'HINT': {
          const item = state.items[state.index];
          return state.phase === 'guess' && item && state.hintsShown < item.hints.length ? { ...state, hintsShown: state.hintsShown + 1 } : state;
        }
        case 'SPOKEN_WRONG': {
          if (state.phase !== 'guess' || state.config.mode !== 'spoken' || state.startedAt === undefined || state.items[state.index]?.id !== action.id) return state;
          return { ...state, spokenMisses: (state.spokenMisses ?? 0) + 1 };
        }
        case 'RIGHT': {
          if (state.phase !== 'guess' || (emojiPresenter(state.config) && state.startedAt === undefined)) return state;
          const scorer = turnOf(state);
          const points = guessPoints(state.hintsShown);
          const ledger = addScore(state.ledger, { key: `i${state.index}`, playerId: scorer, points });
          return { ...state, phase: 'answer', outcome: 'right', scorer, gained: points, ledger, endsAt: undefined };
        }
        case 'MISS':
          if (state.phase !== 'guess') return state;
          return state.players.length > 1 ? { ...state, phase: 'steal', endsAt: undefined } : { ...state, phase: 'answer', outcome: 'missed', gained: 0, endsAt: undefined };
        case 'GUESS': {
          const text = action.text.trim();
          const item = state.items[state.index];
          if (state.config.mode !== 'typed' || !text || !item) return state;
          const stealing = state.phase === 'steal';
          if (!stealing && (state.phase !== 'guess' || state.startedAt === undefined)) return state;
          const player = stealing ? action.player : turnOf(state);
          if (!player || (stealing && !stealersLeft(state).includes(player))) return state;
          if (isRightTitle(item, text)) return module.applyAction(state, stealing ? { type: 'STEAL', player } : { type: 'RIGHT' });
          const next = { ...state, wrong: [...(state.wrong ?? []), { player, text }] };
          return stealing && stealersLeft(next).length === 0 ? module.applyAction(next, { type: 'STEAL' }) : next;
        }
        case 'STEAL': {
          if (state.phase !== 'steal') return state;
          const player = action.player;
          if (player && emojiPresenter(state.config) && (player === turnOf(state) || !state.players.includes(player))) return state;
          if (!player || player === turnOf(state) || !state.players.includes(player)) return { ...state, phase: 'answer', outcome: 'missed', scorer: undefined, gained: 0 };
          const ledger = addScore(state.ledger, { key: `i${state.index}`, playerId: player, points: STEAL_POINTS });
          return { ...state, phase: 'answer', outcome: 'stolen', scorer: player, gained: STEAL_POINTS, ledger };
        }
        case 'NEXT': {
          if (state.phase !== 'answer') return state;
          const index = state.index + 1;
          if (index >= state.items.length) return { ...state, phase: 'final' };
          return { ...state, index, hintsShown: 0, phase: 'guess', outcome: undefined, scorer: undefined, wrong: undefined, spokenMisses: undefined, gained: 0, startedAt: undefined, endsAt: undefined };
        }
        default:
          return state;
      }
    },
    // Presenter controls the spoken turn, while competitors see the shared emojis but not the answer.
    turn: (state) => {
      const host = emojiPresenter(state.config);
      return host && state.phase !== 'final' ? { actors: [host] } : undefined;
    },
    isFinished: (state) => state.phase === 'final',
    usedContentIds: (state) => [...(state.skipped ?? []), ...state.items.map((item) => item.id)]
  };
  return module;
}

export function emojiGuessRanking(state: EmojiGuessState) {
  return ranking(state.ledger, state.players);
}
