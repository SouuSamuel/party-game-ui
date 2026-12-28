import { plannedDeck, replaceContent, type NeutralSkip, type Reserve } from '../engine/neutralSkip';
import { addScores, ranking, type ScoreLedger } from '../engine/scoreboard';
import { drawItems, shuffleWith, type GameModule, type RandomSource } from '../engine/types';
import type { ChallengeCategoryId } from './categories';
import { missingPools, oddOneOutItems, quoteItems, trueFalseItems } from './content';

/**
 * "Desafios": quiz in presenter mode for one phone.
 * The phone shows the question, the group answers out loud, the phone reveals the answer
 * and whoever holds it taps the players who got it right (+1 each).
 */
export type QuizType = 'tf' | 'odd' | 'quote' | 'missing';

export const quizTypes: Array<{ id: QuizType; name: string; description: string }> = [
  { id: 'tf', name: 'Verdadeiro ou falso', description: 'Uma afirmação curiosa: é verdade ou mentira?' },
  { id: 'odd', name: 'Qual não combina?', description: 'Quatro itens, um não pertence ao grupo.' },
  { id: 'quote', name: 'De quem é essa frase?', description: 'Frases famosas de filmes, TV, games e história.' },
  { id: 'missing', name: 'Quem falta?', description: 'Memorize a lista. Depois descubra o que sumiu.' }
];

export type QuizQuestion = {
  id: string;
  type: QuizType;
  category: ChallengeCategoryId;
  prompt: string;
  options: string[];
  /** Index of the right option (for "missing": the item that disappeared). */
  answer: number;
  explanation?: string;
  /** "missing" only: full list shown first; options = list without the missing item. */
  memorize?: string[];
  missingItem?: string;
};

export type QuizConfig = { rounds: number; types: QuizType[]; categories: ChallengeCategoryId[]; seconds: number };
export type QuizPhase = 'memorize' | 'question' | 'answer' | 'final';

export type QuizState = Reserve<QuizQuestion> & {
  config: QuizConfig;
  players: string[];
  questions: QuizQuestion[];
  index: number;
  phase: QuizPhase;
  correct: string[];
  ledger: ScoreLedger;
};

export type QuizAction = NeutralSkip | { type: 'MEMORIZED' } | { type: 'REVEAL' } | { type: 'TOGGLE'; player: string } | { type: 'NEXT' };

export const QUIZ_MIN_PLAYERS = 2;
export const MISSING_SHOWN = 7;

function staticQuestions(): QuizQuestion[] {
  return [
    ...trueFalseItems.map(([category, prompt, isTrue, explanation], index) => ({
      id: `tf-${index + 1}`,
      type: 'tf' as const,
      category,
      prompt,
      options: ['Verdadeiro', 'Falso'],
      answer: isTrue ? 0 : 1,
      explanation
    })),
    ...oddOneOutItems.map(([category, items, odd, explanation], index) => ({
      id: `odd-${index + 1}`,
      type: 'odd' as const,
      category,
      prompt: 'Qual não combina com os outros?',
      options: [...items],
      answer: odd,
      explanation
    })),
    ...quoteItems.map(([category, quote, options], index) => ({
      id: `quote-${index + 1}`,
      type: 'quote' as const,
      category,
      prompt: `"${quote}"`,
      options: [...options],
      answer: 0
    }))
  ];
}

export const quizStaticQuestions = staticQuestions();

function missingQuestions(random: RandomSource): QuizQuestion[] {
  return missingPools.flatMap((pool) =>
    [1, 2, 3].map((variant) => {
      const shown = shuffleWith(pool.items, random).slice(0, Math.min(MISSING_SHOWN, pool.items.length));
      const missingItem = shown[Math.floor(random() * shown.length)];
      return {
        id: `missing-${pool.id}-${variant}`,
        type: 'missing' as const,
        category: pool.category,
        prompt: `${pool.theme}: qual sumiu?`,
        options: shuffleWith(shown.filter((item) => item !== missingItem), random),
        answer: -1,
        memorize: shown,
        missingItem
      };
    })
  );
}

/** Shuffles options (except true/false) and fixes the answer index. */
function shuffleOptions(question: QuizQuestion, random: RandomSource): QuizQuestion {
  if (question.type === 'tf' || question.type === 'missing') return question;
  const right = question.options[question.answer];
  const options = shuffleWith(question.options, random);
  return { ...question, options, answer: options.indexOf(right) };
}

export function questionPool(config: Pick<QuizConfig, 'types' | 'categories'>, random: RandomSource = Math.random) {
  const types = new Set(config.types);
  const categories = new Set(config.categories);
  const all = [...quizStaticQuestions, ...(types.has('missing') ? missingQuestions(random) : [])];
  return all.filter((question) => types.has(question.type) && (categories.size === 0 || categories.has(question.category)));
}

export function currentQuestion(state: QuizState) {
  return state.questions[state.index];
}

export function answerText(question: QuizQuestion) {
  return question.type === 'missing' ? question.missingItem ?? '' : question.options[question.answer];
}

function openQuestion(state: QuizState, index: number): QuizState {
  const question = state.questions[index];
  return { ...state, index, phase: question?.type === 'missing' ? 'memorize' : 'question', correct: [] };
}

export const quizModule: GameModule<QuizState, QuizAction, QuizConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const filtered = questionPool(config, random);
    const pool = filtered.length > 0 ? filtered : questionPool({ types: quizTypes.map((type) => type.id), categories: [] }, random);
    const rounds = Math.max(1, Math.min(config.rounds, pool.length));
    const deck = plannedDeck(pool, rounds, random, options.excludeContentIds); const questions = deck.items.map(question => shuffleOptions(question, random)); const reserve = deck.reserve.map(question => shuffleOptions(question, random));
    const base: QuizState = { config: { ...config, rounds }, players: [...players], questions, reserve, skipped: [], index: 0, phase: 'question', correct: [], ledger: [] };
    return openQuestion(base, 0);
  },
  applyAction(state, action) {
    switch (action.type) {
      case 'SKIP_CONTENT': {
        if (state.phase !== 'question' && state.phase !== 'memorize') return state;
        const next = replaceContent(state.questions, state.index, state, action.id, item => item.id);
        return next ? openQuestion({ ...state, questions: next.items, reserve: next.reserve, skipped: next.skipped }, state.index) : state;
      }
      case 'MEMORIZED':
        return state.phase === 'memorize' ? { ...state, phase: 'question' } : state;
      case 'REVEAL':
        return state.phase === 'question' ? { ...state, phase: 'answer' } : state;
      case 'TOGGLE':
        if (state.phase !== 'answer' || !state.players.includes(action.player)) return state;
        return {
          ...state,
          correct: state.correct.includes(action.player) ? state.correct.filter((player) => player !== action.player) : [...state.correct, action.player]
        };
      case 'NEXT': {
        if (state.phase !== 'answer') return state;
        const ledger = addScores(
          state.ledger,
          state.correct.map((player) => ({ key: `q${state.index}:${player}`, playerId: player, points: 1 }))
        );
        const index = state.index + 1;
        if (index >= state.questions.length) return { ...state, ledger, phase: 'final', correct: [] };
        return openQuestion({ ...state, ledger }, index);
      }
      default:
        return state;
    }
  },
  isFinished: (state) => state.phase === 'final',
  usedContentIds: (state) => [...(state.skipped ?? []), ...state.questions.map((question) => question.id)]
};

export function quizRanking(state: QuizState) {
  return ranking(state.ledger, state.players);
}
