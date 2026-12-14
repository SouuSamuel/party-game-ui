import test from 'node:test';
import { ratingModule, ratingRanking, roundTarget } from '../src/games/rating/state';
import { ratingCategories, ratingTopics } from '../src/games/rating/content';
import { answerText, questionPool, quizModule, quizRanking, quizStaticQuestions, quizTypes } from '../src/games/quiz/state';
import { challengeCategories } from '../src/games/quiz/categories';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}
function seeded(seed = 11) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
const players = ['Ana', 'Bia', 'Caio'];

test('rating bank has enough unique topics per category', () => {
  equal(new Set(ratingTopics.map((topic) => topic.text.toLowerCase())).size, ratingTopics.length, 'Duplicate topic.');
  for (const category of ratingCategories) ok(ratingTopics.filter((topic) => topic.category === category.id).length >= 20, `${category.id} too small.`);
});

test('rating "media": closest to average scores 2, within 1 scores 1', () => {
  let state = ratingModule.createInitialState({ rounds: 2, mode: 'media', categories: [] }, players, { random: seeded() });
  state = ratingModule.applyAction(state, { type: 'START' });
  for (const value of [5, 6, 9]) {
    state = ratingModule.applyAction(state, { type: 'READY' });
    state = ratingModule.applyAction(state, { type: 'GRADE', value });
  }
  equal(state.phase, 'reveal');
  // average 6.67: Ana 1.67 (0), Bia 0.67 (closest + within 1 = 2), Caio 2.33 (0)
  const rows = ratingRanking(state);
  equal(rows[0].playerId, 'Bia');
  equal(rows[0].points, 2);
  equal(rows.find((row) => row.playerId === 'Ana')?.points, 0);
});

test('rating "amigo": target grades first, exact guess scores 3', () => {
  let state = ratingModule.createInitialState({ rounds: 3, mode: 'amigo', categories: [] }, players, { random: seeded() });
  equal(roundTarget(state), 'Ana');
  equal(state.order[0], 'Ana', 'Target grades first.');
  state = ratingModule.applyAction(state, { type: 'START' });
  for (const value of [7, 7, 8]) {
    state = ratingModule.applyAction(state, { type: 'READY' });
    state = ratingModule.applyAction(state, { type: 'GRADE', value });
  }
  const result = state.history[0];
  equal(result.gained.Bia, 3);
  equal(result.gained.Caio, 1);
  equal(result.gained.Ana, undefined, 'Target does not score.');
  state = ratingModule.applyAction(state, { type: 'NEXT' });
  equal(roundTarget(state), 'Bia', 'Target rotates.');
  equal(ratingModule.applyAction(state, { type: 'GRADE', value: 11 }), state, 'Invalid grade ignored.');
});

test('quiz bank is consistent', () => {
  const ids = new Set(quizStaticQuestions.map((question) => question.id));
  equal(ids.size, quizStaticQuestions.length, 'Duplicate question id.');
  for (const question of quizStaticQuestions) {
    ok(question.answer >= 0 && question.answer < question.options.length, `${question.id} answer out of range.`);
    equal(new Set(question.options).size, question.options.length, `${question.id} has repeated options.`);
    ok(challengeCategories.some((category) => category.id === question.category), `${question.id} bad category.`);
  }
  ok(quizStaticQuestions.length >= 150, `Expected 150+ questions, got ${quizStaticQuestions.length}.`);
  for (const category of challengeCategories) {
    ok(questionPool({ types: quizTypes.map((type) => type.id), categories: [category.id] }, seeded()).length >= 10, `${category.id} has fewer than 10 questions.`);
  }
});

test('quiz flow: reveal, mark, score once, missing item', () => {
  let state = quizModule.createInitialState({ rounds: 3, types: ['missing'], categories: [], seconds: 0 }, players, { random: seeded() });
  equal(state.phase, 'memorize');
  const question = state.questions[0];
  ok(question.memorize && question.missingItem && question.memorize.includes(question.missingItem), 'Missing item must be in the memorized list.');
  ok(!question.options.includes(question.missingItem ?? ''), 'Missing item must not be in the remaining list.');
  equal(answerText(question), question.missingItem);
  state = quizModule.applyAction(state, { type: 'MEMORIZED' });
  state = quizModule.applyAction(state, { type: 'REVEAL' });
  state = quizModule.applyAction(state, { type: 'TOGGLE', player: 'Ana' });
  state = quizModule.applyAction(state, { type: 'TOGGLE', player: 'Bia' });
  state = quizModule.applyAction(state, { type: 'TOGGLE', player: 'Bia' });
  state = quizModule.applyAction(state, { type: 'NEXT' });
  equal(state.index, 1);
  const rows = quizRanking(state);
  equal(rows[0].playerId, 'Ana');
  equal(rows[0].points, 1);
  equal(rows.find((row) => row.playerId === 'Bia')?.points, 0);
});

test('quiz options keep the right answer after shuffling', () => {
  const state = quizModule.createInitialState({ rounds: 30, types: ['quote', 'answer', 'odd'], categories: [], seconds: 0 }, players, { random: seeded(5) });
  for (const question of state.questions) {
    const original = quizStaticQuestions.find((item) => item.id === question.id);
    ok(original, 'Question must exist in bank.');
    equal(question.options[question.answer], original!.options[original!.answer], `${question.id} answer moved.`);
  }
});
