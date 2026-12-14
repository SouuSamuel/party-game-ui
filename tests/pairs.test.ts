import test from 'node:test';
import { interleaveTeams, pairUp, randomPairs, teamName, validTeams } from '../src/games/engine/teams';
import { callerOf, currentTurnPlayer, doubtModule, doubtRanking, performerOf } from '../src/games/writing/doubt';
import { scoreWave, waveModule, waveRanking } from '../src/games/writing/wave';
import { pairGradePoints, ratingModule, ratingRanking } from '../src/games/rating/state';
import { turnPartners, turnPlayer, whoAmIModule, whoAmIRanking } from '../src/games/who-am-i/state';
import { quizModule, quizRanking } from '../src/games/quiz/state';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}
const four = ['Samuel', 'Bruno', 'Ana', 'Betina'];
const pairs = [
  ['Samuel', 'Bruno'],
  ['Ana', 'Betina']
];

test('pairs helpers', () => {
  equal(pairUp(four).length, 2);
  equal(pairUp(['A', 'B', 'C', 'D', 'E'])[1].length, 3, 'Odd player joins the last pair.');
  equal(randomPairs(four).flat().length, 4);
  equal(teamName(['Ana', 'Betina']), 'Ana & Betina');
  equal(interleaveTeams(pairs).join(','), 'Samuel,Ana,Bruno,Betina');
  equal(validTeams([['Ana']], four), undefined, 'One-member teams are invalid.');
  equal(validTeams([['Ana', 'Bia'], ['Ana', 'Caio']], ['Ana', 'Bia', 'Caio']), undefined, 'Nobody can be in two pairs.');
});

test('doubt pairs: caller bets on the partner and the pair scores', () => {
  let state = doubtModule.createInitialState({ rounds: 2, seconds: 30, teams: pairs }, four);
  equal(state.players.join('|'), 'Samuel & Bruno|Ana & Betina');
  const first = currentTurnPlayer(state);
  equal(callerOf(state, first), 'Samuel');
  equal(performerOf(state, first), 'Bruno');
  state = doubtModule.applyAction(state, { type: 'BID', value: 5 });
  equal(callerOf(state, currentTurnPlayer(state)), 'Ana');
  state = doubtModule.applyAction(state, { type: 'BID', value: 8 });
  state = doubtModule.applyAction(state, { type: 'DOUBT', now: 0 });
  equal(performerOf(state, state.bidder), 'Betina', 'The partner of the last bidder must perform.');
  for (let index = 0; index < 8; index += 1) state = doubtModule.applyAction(state, { type: 'COUNT', delta: 1 });
  equal(state.phase, 'result');
  equal(doubtRanking(state)[0].playerId, 'Ana & Betina');
  equal(doubtRanking(state)[0].points, 8);
  state = doubtModule.applyAction(state, { type: 'NEXT' });
  equal(callerOf(state, 'Samuel & Bruno'), 'Bruno', 'Roles swap next round.');
});

test('wave pairs: a matching pair scores 3', () => {
  const gained = scoreWave({ Samuel: 'Praia', Bruno: 'praia', Ana: 'Sol', Betina: 'Mar' }, pairs);
  equal(gained['Samuel & Bruno'], 3);
  equal(gained['Ana & Betina'], 0);
  let state = waveModule.createInitialState({ rounds: 1, teams: pairs }, four);
  state = waveModule.applyAction(state, { type: 'START' });
  for (const word of ['casa', 'casa', 'casa', 'lar']) {
    state = waveModule.applyAction(state, { type: 'READY' });
    state = waveModule.applyAction(state, { type: 'ANSWER', text: word });
  }
  equal(state.phase, 'reveal');
  const rows = waveRanking(state);
  equal(rows.length, 2, 'Ranking lists the pairs.');
  equal(rows[0].playerId, 'Samuel & Bruno', `Interleaved order is ${state.players.join(',')}.`);
});

test('rating "dupla": same grade 3, one apart 1', () => {
  equal(pairGradePoints([7, 7]), 3);
  equal(pairGradePoints([7, 8]), 1);
  equal(pairGradePoints([2, 8]), 0);
  let state = ratingModule.createInitialState({ rounds: 1, mode: 'dupla', categories: [], teams: pairs }, four);
  state = ratingModule.applyAction(state, { type: 'START' });
  const grades: Record<string, number> = { Samuel: 7, Bruno: 7, Ana: 3, Betina: 4 };
  for (let index = 0; index < 4; index += 1) {
    const grader = state.order[state.turn];
    state = ratingModule.applyAction(state, { type: 'READY' });
    state = ratingModule.applyAction(state, { type: 'GRADE', value: grades[grader] });
  }
  const rows = ratingRanking(state);
  equal(rows[0].playerId, 'Samuel & Bruno');
  equal(rows[0].points, 3);
  equal(rows[1].points, 1);
  const fallback = ratingModule.createInitialState({ rounds: 1, mode: 'dupla', categories: [] }, four);
  equal(fallback.config.mode, 'media', 'Without pairs it falls back to the group average.');
});

test('who am I pairs: partner answers and the pair scores', () => {
  let state = whoAmIModule.createInitialState({ seconds: 60, turnsPerPlayer: 1, categories: [], teams: pairs }, four);
  equal(turnPlayer(state), 'Samuel');
  equal(turnPartners(state).join(), 'Bruno');
  state = whoAmIModule.applyAction(state, { type: 'START', now: 0 });
  state = whoAmIModule.applyAction(state, { type: 'FINISH', outcome: 'guessed' });
  equal(whoAmIRanking(state)[0].playerId, 'Samuel & Bruno');
  equal(whoAmIRanking(state)[0].points, 3);
});

test('games that take pair names as participants score the pairs', () => {
  let state = quizModule.createInitialState({ rounds: 1, types: ['tf'], categories: [], seconds: 0 }, pairs.map(teamName));
  state = quizModule.applyAction(state, { type: 'REVEAL' });
  state = quizModule.applyAction(state, { type: 'TOGGLE', player: 'Ana & Betina' });
  state = quizModule.applyAction(state, { type: 'NEXT' });
  ok(state.phase === 'final', 'Quiz ends after one question.');
  equal(quizRanking(state)[0].playerId, 'Ana & Betina');
});
