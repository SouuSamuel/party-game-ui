import test from 'node:test';
import {
  EARLY_PENALTY,
  currentValue,
  hiddenQuestionModule as m,
  hiddenQuestionRanking,
  hiddenQuestions,
  isRightGuess,
  splitWord,
  turnOf,
  type HiddenQuestionState
} from '../src/games/hidden-question/state';
import { scoreTotals } from '../src/games/engine/scoreboard';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
const players = ['Ana', 'Bia', 'Caio'];

test('question bank is big, unique and well formed', () => {
  ok(hiddenQuestions.length >= 120, `Need 120+ questions, have ${hiddenQuestions.length}.`);
  equal(new Set(hiddenQuestions.map((item) => item.words.join(' ').toLowerCase())).size, hiddenQuestions.length, 'Repeated question.');
  for (const item of hiddenQuestions) {
    ok(item.words.length >= 4 && item.words.length <= 26, `${item.id} has ${item.words.length} words.`);
    ok(item.words[item.words.length - 1].endsWith('?'), `${item.id} must end with "?".`);
    ok(item.answer.trim(), `${item.id} needs an answer.`);
    ok(isRightGuess(item, item.answer), `${item.id} answer must match itself.`);
  }
});

test('typed guesses ignore accents, case, articles and small typos', () => {
  const item = { answer: 'Júpiter', accept: [] };
  ok(isRightGuess(item, 'jupiter'), 'accents');
  ok(isRightGuess(item, '  JÚPITER! '), 'case/punctuation');
  ok(isRightGuess(item, 'o jupter'), 'article + 1 typo');
  ok(!isRightGuess(item, 'saturno'), 'wrong answer');
  ok(!isRightGuess({ answer: 'Sol', accept: [] }, 'sal'), 'short answers need exact match');
  ok(isRightGuess({ answer: 'Baleia-azul', accept: ['baleia'] }, 'baleia azul'), 'hyphen');
  equal(splitWord('solar,').punctuation, ',');
  equal(splitWord('vermelha?').core, 'vermelha');
});

test('open a word, miss passes the turn, right scores hidden words', () => {
  let s = m.createInitialState({ mode: 'typed', rotations: 2, earlyGuess: false }, players, { random: seeded(3) });
  equal(s.items.length, 6, 'players x rotations rounds');
  equal(turnOf(s), 'Ana');
  const total = s.items[0].words.length;
  s = m.applyAction(s, { type: 'OPEN', word: 0 });
  equal(s.phase, 'guess');
  equal(currentValue(s), total - 1);
  s = m.applyAction(s, { type: 'GUESS', text: 'zzzz errado' });
  equal(s.phase, 'open');
  equal(turnOf(s), 'Bia', 'miss passes the turn');
  s = m.applyAction(s, { type: 'OPEN', word: 0 });
  const again = m.applyAction(s, { type: 'OPEN', word: 0 });
  equal(again.phase, 'open');
  s = m.applyAction(s, { type: 'OPEN', word: 1 });
  s = m.applyAction(s, { type: 'GUESS', text: s.items[0].answer });
  equal(s.phase, 'result');
  equal(s.winner, 'Bia');
  equal(s.gained, total - 2);
  s = m.applyAction(s, { type: 'NEXT' });
  equal(turnOf(s), 'Bia', 'next round starts with the next player');
});

test('last round is worth double and the match ends', () => {
  let s = m.createInitialState({ mode: 'typed', rotations: 1, earlyGuess: false }, ['Ana', 'Bia'], { random: seeded(7) });
  s = m.applyAction(s, { type: 'GIVE_UP' });
  s = m.applyAction(s, { type: 'NEXT' });
  s = m.applyAction(s, { type: 'OPEN', word: 0 });
  equal(currentValue(s), (s.items[1].words.length - 1) * 2);
  s = m.applyAction(s, { type: 'GUESS', text: s.items[1].answer });
  s = m.applyAction(s, { type: 'NEXT' });
  equal(s.phase, 'final');
  equal(m.isFinished(s), true);
});

test('host mode: host does not play and decides', () => {
  let s = m.createInitialState({ mode: 'host', host: 'Caio', rotations: 1, earlyGuess: false }, players, { random: seeded(2) });
  equal(s.players.join(), 'Ana,Bia');
  s = m.applyAction(s, { type: 'OPEN', word: 2 });
  equal(m.turn?.(s)?.actors?.[0], 'Caio', 'host acts on the guess');
  s = m.applyAction(s, { type: 'GUESS', right: true });
  equal(s.winner, 'Ana');
  equal(hiddenQuestionRanking(s)[0].playerId, 'Ana');
});

test('early guess: worth every hidden word +1, a miss costs points and the turn', () => {
  let s = m.createInitialState({ mode: 'typed', rotations: 2, earlyGuess: true }, players, { random: seeded(4) });
  const total = s.items[0].words.length;
  s = m.applyAction(s, { type: 'EARLY' });
  equal(currentValue(s), total + 1);
  s = m.applyAction(s, { type: 'GUESS', text: 'nada a ver' });
  equal(scoreTotals(s.ledger, s.players).Ana, -EARLY_PENALTY);
  equal(turnOf(s), 'Bia');
  // The group accepts Ana's answer: penalty undone, points given.
  s = m.applyAction(s, { type: 'ACCEPT_LAST' });
  equal(s.winner, 'Ana');
  equal(scoreTotals(s.ledger, s.players).Ana, total + 1);
});

test('when every word is open, each player gets one last try', () => {
  let s: HiddenQuestionState = m.createInitialState({ mode: 'typed', rotations: 1, earlyGuess: false }, players, { random: seeded(9) });
  const words = s.items[0].words.length;
  for (let i = 0; i < words; i += 1) {
    s = m.applyAction(s, { type: 'OPEN', word: i });
    s = m.applyAction(s, { type: 'GUESS', text: 'qqqqqq' });
  }
  for (let i = 0; i < players.length && s.phase !== 'result'; i += 1) s = m.applyAction(s, { type: 'GUESS', text: 'qqqqqq' });
  equal(s.phase, 'result');
  equal(s.winner, undefined);
});
