import { addScore, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, type GameModule, type TurnGate } from '../engine/types';
import type { ChallengeCategoryId } from '../quiz/categories';
import { hiddenQuestionItems } from './content';

/**
 * "Respostas sem Perguntas": a word-by-word hangman of a hidden question.
 * The board shows one numbered slot per word. On your turn you open one word and then answer
 * the hidden question. Right = as many points as words still hidden (min 1); wrong = next player.
 * Last round is worth double. Optional "chute sem abrir": answer before opening, for every hidden
 * word (+1), but lose EARLY_PENALTY points and the turn if wrong.
 * Two ways to check: a host who sees the question and doesn't play (spoken guesses), or typed
 * guesses checked by the app (accents, case, articles and small typos don't matter).
 */
export type HiddenQuestionItem = {
  id: string;
  category: ChallengeCategoryId;
  words: string[];
  answer: string;
  accept: string[];
};

export type HiddenQuestionMode = 'host' | 'typed';
export type HiddenQuestionConfig = {
  mode: HiddenQuestionMode;
  /** Host mode: who reads and checks (doesn't score). */
  host?: string;
  /** Full rotations: every player starts one round per rotation. */
  rotations: number;
  earlyGuess: boolean;
};

export type HiddenQuestionPhase = 'open' | 'guess' | 'result' | 'final';
export type WrongGuess = { player: string; text?: string; early: boolean };

export type HiddenQuestionState = {
  config: HiddenQuestionConfig;
  /** Players who score (host excluded). */
  players: string[];
  items: HiddenQuestionItem[];
  round: number;
  /** Index into players of whoever is on turn. */
  turn: number;
  opened: number[];
  phase: HiddenQuestionPhase;
  /** True while the turn is an early guess (no word opened this turn). */
  early: boolean;
  /** After every word is open: turns left before the round ends with no winner. */
  lastCalls?: number;
  wrong: WrongGuess[];
  /** Last guess result, for the screen (and to undo a typed miss the group accepts). */
  last?: { player: string; text?: string; right: boolean; points: number; early: boolean };
  winner?: string;
  gained: number;
  ledger: ScoreLedger;
};

export type HiddenQuestionAction =
  | { type: 'OPEN'; word: number }
  | { type: 'EARLY' }
  | { type: 'CANCEL_EARLY' }
  /** Host mode: host says right or wrong. Typed mode: `text` is checked by the app. */
  | { type: 'GUESS'; right?: boolean; text?: string }
  /** Typed mode: the group accepts the last typed answer the app refused. */
  | { type: 'ACCEPT_LAST' }
  | { type: 'GIVE_UP' }
  | { type: 'NEXT' };

export const HIDDEN_QUESTION_MIN_PLAYERS = 2;
export const EARLY_PENALTY = 3;

export const hiddenQuestions: HiddenQuestionItem[] = hiddenQuestionItems.map(([category, question, answer, accept = []], index) => ({
  id: `hq-${index + 1}`,
  category,
  words: question.split(/\s+/).filter(Boolean),
  answer,
  accept
}));

/** Lowercase, no accents, no punctuation, no leading articles, single spaces. */
export function normalizeGuess(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(o|a|os|as|um|uma|the|el|la) /, '');
}

export function editDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** True when a typed guess matches the answer or an accepted variant (1 typo from 5 letters, 2 from 9). */
export function isRightGuess(item: Pick<HiddenQuestionItem, 'answer' | 'accept'>, text: string) {
  const guess = normalizeGuess(text);
  if (!guess) return false;
  return [item.answer, ...item.accept].some((option) => {
    const target = normalizeGuess(option);
    if (guess === target || guess.replace(/\s/g, '') === target.replace(/\s/g, '')) return true;
    const allowed = target.length >= 9 ? 2 : target.length >= 5 ? 1 : 0;
    return allowed > 0 && editDistance(guess, target) <= allowed;
  });
}

/** Word as shown on the board: trailing punctuation stays visible even while hidden. */
export function splitWord(word: string) {
  const match = /^(.*?)([.,!?;:…]*)$/.exec(word);
  return { core: match?.[1] ?? word, punctuation: match?.[2] ?? '' };
}

export function totalRounds(state: Pick<HiddenQuestionState, 'items'>) {
  return state.items.length;
}

export function isLastRound(state: Pick<HiddenQuestionState, 'round' | 'items'>) {
  return state.round === state.items.length - 1;
}

export function hiddenCount(state: Pick<HiddenQuestionState, 'items' | 'round' | 'opened'>) {
  const item = state.items[state.round];
  return item ? item.words.length - state.opened.length : 0;
}

/** Points a right answer is worth right now. */
export function currentValue(state: HiddenQuestionState) {
  const base = state.early ? hiddenCount(state) + 1 : Math.max(1, hiddenCount(state));
  return base * (isLastRound(state) ? 2 : 1);
}

export function turnOf(state: Pick<HiddenQuestionState, 'players' | 'turn'>) {
  return state.players[state.turn % state.players.length];
}

function startRound(state: HiddenQuestionState, round: number): HiddenQuestionState {
  return {
    ...state,
    round,
    turn: round % state.players.length,
    opened: [],
    phase: 'open',
    early: false,
    lastCalls: undefined,
    wrong: [],
    last: undefined,
    winner: undefined,
    gained: 0
  };
}

function score(state: HiddenQuestionState, player: string, points: number, early: boolean, text?: string): HiddenQuestionState {
  const ledger = addScore(state.ledger, { key: `r${state.round}:win`, playerId: player, points });
  return { ...state, ledger, phase: 'result', winner: player, gained: points, opened: state.items[state.round].words.map((_, index) => index), last: { player, text, right: true, points, early } };
}

function miss(state: HiddenQuestionState, player: string, early: boolean, text?: string): HiddenQuestionState {
  const value = currentValue(state);
  let ledger = state.ledger;
  if (early) ledger = addScore(ledger, { key: `r${state.round}:early:${player}:${state.wrong.length}`, playerId: player, points: -EARLY_PENALTY });
  const wrong = [...state.wrong, { player, text, early }];
  const item = state.items[state.round];
  const allOpen = state.opened.length >= item.words.length;
  const lastCalls = allOpen ? (state.lastCalls ?? state.players.length) - 1 : undefined;
  const last = { player, text, right: false, points: value, early };
  if (allOpen && (lastCalls ?? 0) <= 0) {
    return { ...state, ledger, wrong, last, lastCalls: 0, phase: 'result', winner: undefined, gained: 0 };
  }
  return { ...state, ledger, wrong, last, lastCalls, early: false, turn: state.turn + 1, phase: allOpen ? 'guess' : 'open' };
}

export const hiddenQuestionModule: GameModule<HiddenQuestionState, HiddenQuestionAction, HiddenQuestionConfig> = {
  createInitialState(config, roster, options = {}) {
    const host = config.mode === 'host' && config.host && roster.includes(config.host) ? config.host : undefined;
    const mode = config.mode === 'host' && host ? 'host' : 'typed';
    const players = roster.filter((player) => player !== host);
    const rotations = Math.max(1, Math.min(4, config.rotations));
    const count = Math.max(1, Math.min(players.length * rotations, hiddenQuestions.length));
    const base: HiddenQuestionState = {
      config: { ...config, mode, host, rotations },
      players,
      items: drawItems(hiddenQuestions, count, options.random, options.excludeContentIds),
      round: 0,
      turn: 0,
      opened: [],
      phase: 'open',
      early: false,
      wrong: [],
      gained: 0,
      ledger: []
    };
    return startRound(base, 0);
  },
  applyAction(state, action) {
    const item = state.items[state.round];
    switch (action.type) {
      case 'OPEN': {
        if (state.phase !== 'open' || !item) return state;
        if (action.word < 0 || action.word >= item.words.length || state.opened.includes(action.word)) return state;
        return { ...state, opened: [...state.opened, action.word], phase: 'guess', early: false, last: undefined };
      }
      case 'EARLY':
        return state.phase === 'open' && state.config.earlyGuess ? { ...state, phase: 'guess', early: true, last: undefined } : state;
      case 'CANCEL_EARLY':
        return state.phase === 'guess' && state.early ? { ...state, phase: 'open', early: false } : state;
      case 'GUESS': {
        if (state.phase !== 'guess' || !item) return state;
        const player = turnOf(state);
        if (state.config.mode === 'host') {
          if (action.right === undefined) return state;
          return action.right ? score(state, player, currentValue(state), state.early) : miss(state, player, state.early);
        }
        const text = (action.text ?? '').trim();
        if (!text) return state;
        return isRightGuess(item, text) ? score(state, player, currentValue(state), state.early, text) : miss(state, player, state.early, text);
      }
      case 'ACCEPT_LAST': {
        const last = state.last;
        if (state.config.mode !== 'typed' || !last || last.right || state.winner) return state;
        // Undo the early penalty, if any, and give the points the guess was worth.
        const ledger = state.ledger.filter((entry) => !(entry.key.startsWith(`r${state.round}:early:${last.player}:`) && entry.points < 0 && last.early));
        return score({ ...state, ledger }, last.player, last.points, last.early, last.text);
      }
      case 'GIVE_UP':
        return state.phase === 'open' || state.phase === 'guess' ? { ...state, phase: 'result', winner: undefined, gained: 0, opened: item.words.map((_, index) => index) } : state;
      case 'NEXT': {
        if (state.phase !== 'result') return state;
        const round = state.round + 1;
        if (round >= state.items.length) return { ...state, phase: 'final' };
        return startRound(state, round);
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  usedContentIds: (state) => state.items.map((item) => item.id),
  turn(state): TurnGate | undefined {
    if (state.phase === 'final' || state.phase === 'result') return undefined;
    const player = turnOf(state);
    if (state.config.mode === 'host' && state.config.host) {
      return state.phase === 'guess' ? { actors: [state.config.host], waitTitle: `${player} está chutando`, waitText: `${state.config.host} confere a resposta.` } : { actors: [player, state.config.host] };
    }
    return { actors: [player] };
  }
};

export function hiddenQuestionRanking(state: HiddenQuestionState) {
  return ranking(state.ledger, state.players);
}
