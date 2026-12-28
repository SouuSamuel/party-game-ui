import test from 'node:test';
import { rankingModule, rankingRanking, scoreOrder, PERFECT_BONUS } from '../src/games/ranking/state';
import { rankingSets } from '../src/games/ranking/content';
import { buildTeams, clueModule, clueRanking, clueTabooCards, clueWordCards, turnExplainer, turnTeam } from '../src/games/clue/state';
import { guessPoints, turnPlayer, whoAmIIdentities, whoAmIModule, whoAmIRanking } from '../src/games/who-am-i/state';
import { battleModule, battleRanking } from '../src/games/writing/battle';
import { groupAnswers, normalizeAnswer, waveModule, waveRanking } from '../src/games/writing/wave';
import { canSkipDoubtChallenge, doubtModule, doubtRanking, currentTurnPlayer } from '../src/games/writing/doubt';
import { lastLine, storyModule } from '../src/games/writing/story';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}
function seeded(seed = 3) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}
const four = ['Ana', 'Bia', 'Caio', 'Duda'];

test('ranking sets have 5 unique items and scoring gives a perfect bonus', () => {
  ok(rankingSets.length >= 25, 'Need at least 25 ranking sets.');
  for (const set of rankingSets) {
    equal(set.items.length, 5, `${set.id} must have 5 items.`);
    equal(new Set(set.items.map((item) => item.label)).size, 5, `${set.id} has repeated items.`);
  }
  equal(scoreOrder([0, 1, 2, 3, 4], 5), 5 + PERFECT_BONUS);
  equal(scoreOrder([1, 0, 2, 3, 4], 5), 3);
});

test('ranking flow scores every player once and rejects bad orders', () => {
  let state = rankingModule.createInitialState({ rounds: 2, categories: [] }, ['Ana', 'Bia'], { random: seeded() });
  ok(state.rounds[0].shown.some((value, index) => value !== index), 'Items must not be shown already sorted.');
  state = rankingModule.applyAction(state, { type: 'START' });
  state = rankingModule.applyAction(state, { type: 'READY' });
  equal(rankingModule.applyAction(state, { type: 'SUBMIT', order: [0, 0, 1, 2, 3] }), state, 'Repeated index rejected.');
  state = rankingModule.applyAction(state, { type: 'SUBMIT', order: [0, 1, 2, 3, 4] });
  state = rankingModule.applyAction(state, { type: 'READY' });
  state = rankingModule.applyAction(state, { type: 'SUBMIT', order: [4, 3, 2, 1, 0] });
  equal(state.phase, 'reveal');
  equal(rankingRanking(state)[0].playerId, 'Ana');
  equal(rankingRanking(state)[0].points, 5 + PERFECT_BONUS);
  equal(state.gained.Bia, 1);
});

test('clue teams are balanced and explainers rotate', () => {
  const teams = buildTeams(['A', 'B', 'C', 'D', 'E'], 2);
  equal(teams.length, 2);
  equal(teams[0].members.length, 3);
  equal(buildTeams(['A', 'B', 'C', 'D'], 4).length, 2, 'Each team needs at least 2 players.');
  let state = clueModule.createInitialState({ mode: 'livre', teams: 2, seconds: 60, turnsPerTeam: 2, skipPenalty: true }, four, { random: seeded() });
  equal(state.totalTurns, 4);
  const firstExplainer = turnExplainer(state);
  state = clueModule.applyAction(state, { type: 'START', now: 1000 });
  equal(state.endsAt, 61000);
  state = clueModule.applyAction(state, { type: 'MARK', result: 'correct' });
  state = clueModule.applyAction(state, { type: 'MARK', result: 'correct' });
  state = clueModule.applyAction(state, { type: 'MARK', result: 'skip' });
  state = clueModule.applyAction(state, { type: 'END' });
  equal(clueRanking(state).find((row) => row.playerId === turnTeam(state).name)?.points, 1, '2 correct - 1 skip penalty.');
  state = clueModule.applyAction(state, { type: 'NEXT' });
  state = clueModule.applyAction(state, { type: 'START', now: 0 });
  state = clueModule.applyAction(state, { type: 'END' });
  state = clueModule.applyAction(state, { type: 'NEXT' });
  equal(state.turn, 2);
  ok(turnExplainer(state) !== firstExplainer, 'Same team must rotate the explainer.');
  ok(clueWordCards.length >= 200 && clueTabooCards.length >= 100, 'Card banks too small.');
  for (const card of clueTabooCards) equal(card.forbidden?.length, 4, `${card.word} needs 4 forbidden words.`);
});

test('who am I scores by number of questions and rotates players', () => {
  equal(guessPoints(5), 3);
  equal(guessPoints(15), 2);
  equal(guessPoints(25), 1);
  ok(whoAmIIdentities.length >= 100, 'Need 100+ identities.');
  let state = whoAmIModule.createInitialState({ seconds: 60, turnsPerPlayer: 1, categories: [] }, ['Ana', 'Bia', 'Caio'], { random: seeded() });
  equal(turnPlayer(state), 'Ana');
  state = whoAmIModule.applyAction(state, { type: 'START', now: 0 });
  for (let index = 0; index < 12; index += 1) state = whoAmIModule.applyAction(state, { type: 'QUESTION' });
  state = whoAmIModule.applyAction(state, { type: 'FINISH', outcome: 'guessed' });
  equal(whoAmIRanking(state)[0].points, 2);
  state = whoAmIModule.applyAction(state, { type: 'FINISH', outcome: 'guessed' });
  equal(whoAmIRanking(state)[0].points, 2, 'Finishing twice must not score twice.');
  state = whoAmIModule.applyAction(state, { type: 'NEXT' });
  equal(turnPlayer(state), 'Bia');
});

test('battle caps tallies at the number of categories', () => {
  let state = battleModule.createInitialState({ rounds: 2, categoriesPerRound: 5, seconds: 0 }, ['Ana', 'Bia'], { random: seeded() });
  equal(state.rounds[0].categories.length, 5);
  ok(state.rounds[0].letter !== state.rounds[1].letter, 'Letters must not repeat.');
  state = battleModule.applyAction(state, { type: 'START', now: 0 });
  equal(state.endsAt, undefined, 'No timer when seconds is 0.');
  state = battleModule.applyAction(state, { type: 'STOP' });
  state = battleModule.applyAction(state, { type: 'SCORE', tallies: { Ana: { unique: 4, repeated: 1 }, Bia: { unique: 9, repeated: 9 } } });
  equal(state.gained.Ana, 45);
  equal(state.gained.Bia, 50, 'Bia capped at 5 unique answers.');
  equal(battleRanking(state)[0].playerId, 'Bia');
});

test('mesma onda groups answers ignoring accents and case', () => {
  equal(normalizeAnswer('  Avião! '), 'aviao');
  const groups = groupAnswers({ Ana: 'Areia', Bia: 'areia', Caio: 'Sol' });
  equal(groups[0].players.length, 2);
  let state = waveModule.createInitialState({ rounds: 1 }, ['Ana', 'Bia', 'Caio'], { random: seeded() });
  state = waveModule.applyAction(state, { type: 'START' });
  for (const text of ['Areia', 'ÁREIA', 'Sol']) {
    state = waveModule.applyAction(state, { type: 'READY' });
    state = waveModule.applyAction(state, { type: 'ANSWER', text });
  }
  equal(state.gained.Ana, 1);
  equal(state.gained.Caio, 0);
  equal(waveRanking(state)[0].points, 1);
});

test('doubt: bids must rise, success pays the bidder, failure pays the doubter', () => {
  let state = doubtModule.createInitialState({ rounds: 2, seconds: 30 }, ['Ana', 'Bia', 'Caio'], { random: seeded() });
  equal(doubtModule.applyAction(state, { type: 'DOUBT', now: 0 }), state, 'Cannot doubt before the first bid.');
  state = doubtModule.applyAction(state, { type: 'BID', value: 3 });
  equal(doubtModule.applyAction(state, { type: 'BID', value: 3 }), state, 'Bid must rise.');
  state = doubtModule.applyAction(state, { type: 'BID', value: 5 });
  equal(currentTurnPlayer(state), 'Caio');
  state = doubtModule.applyAction(state, { type: 'DOUBT', now: 0 });
  equal(state.bidder, 'Bia');
  equal(state.doubter, 'Caio');
  for (let index = 0; index < 5; index += 1) state = doubtModule.applyAction(state, { type: 'COUNT', delta: 1 });
  equal(state.phase, 'result');
  equal(doubtRanking(state)[0].playerId, 'Bia');
  equal(doubtRanking(state)[0].points, 5);
  state = doubtModule.applyAction(state, { type: 'NEXT' });
  equal(currentTurnPlayer(state), 'Bia', 'Next round starts with the next player.');
  state = doubtModule.applyAction(state, { type: 'BID', value: 4 });
  state = doubtModule.applyAction(state, { type: 'DOUBT', now: 0 });
  state = doubtModule.applyAction(state, { type: 'TIME_UP' });
  equal(doubtRanking(state).find((row) => row.playerId === 'Caio')?.points, 4);
});

test('doubt: replacing unknown content keeps round, turn and scores unchanged', () => {
  let state = doubtModule.createInitialState({ rounds: 3, seconds: 30 }, ['Ana', 'Bia', 'Caio'], { random: seeded() });
  const initial = state;
  const skipped = state.challenges[0].id;
  const action = { type: 'SKIP_CHALLENGE' as const, challengeId: skipped };
  ok(canSkipDoubtChallenge(state), 'A fresh challenge can be replaced.');
  state = doubtModule.applyAction(state, action);
  ok(state.challenges[0].id !== skipped, 'The skipped challenge must be replaced.');
  equal(state.challenges.length, initial.challenges.length);
  equal(state.challenges[1].id, initial.challenges[1].id);
  equal(state.round, initial.round);
  equal(currentTurnPlayer(state), currentTurnPlayer(initial));
  equal(state.ledger, initial.ledger);
  equal(state.bid, 0);
  ok(doubtModule.usedContentIds?.(state).includes(skipped), 'The skipped challenge is remembered for replay.');
  equal(doubtModule.applyAction(state, action), state, 'A stale or double tap must not replace a second challenge.');
  state = doubtModule.applyAction(state, { type: 'BID', value: 3 });
  equal(doubtModule.applyAction(state, { type: 'SKIP_CHALLENGE', challengeId: state.challenges[0].id }), state, 'No replacement after a bid.');
});

test('doubt: repeated neutral skips use unique reserve content and safely stop when exhausted', () => {
  let state = doubtModule.createInitialState({ rounds: 2, seconds: 30 }, four, { random: seeded() });
  const seen = new Set(state.challenges.map(({ id }) => id));
  const originalCount = state.reserveChallenges?.length ?? 0;
  for (let i = 0; i < originalCount; i += 1) {
    state = doubtModule.applyAction(state, { type: 'SKIP_CHALLENGE', challengeId: state.challenges[0].id });
    ok(!seen.has(state.challenges[0].id), 'Replacement must never repeat already scheduled or skipped content.');
    seen.add(state.challenges[0].id);
    equal(state.round, 0);
    equal(state.turn, 0);
    equal(state.ledger.length, 0);
  }
  equal(canSkipDoubtChallenge(state), false);
  equal(doubtModule.applyAction(state, { type: 'SKIP_CHALLENGE', challengeId: state.challenges[0].id }), state);
});

test('doubt: a skip in an older match preserves points already earned and the next player', () => {
  let state = doubtModule.createInitialState({ rounds: 2, seconds: 30 }, four, { random: seeded() });
  state = doubtModule.applyAction(state, { type: 'BID', value: 2 });
  state = doubtModule.applyAction(state, { type: 'DOUBT', now: 0 });
  state = doubtModule.applyAction(state, { type: 'COUNT', delta: 1 });
  state = doubtModule.applyAction(state, { type: 'COUNT', delta: 1 });
  state = doubtModule.applyAction(state, { type: 'NEXT' });
  const previous = { ...state, reserveChallenges: undefined, skippedChallengeIds: undefined };
  const next = doubtModule.applyAction(previous, { type: 'SKIP_CHALLENGE', challengeId: previous.challenges[1].id });
  ok(next.challenges[1].id !== previous.challenges[1].id, 'Legacy serialized state can still replace a challenge.');
  equal(next.round, 1);
  equal(currentTurnPlayer(next), 'Bia');
  equal(next.ledger, previous.ledger);
  equal(doubtRanking(next)[0].points, 2);
});

test('story shows only the last line and ends after every lap', () => {
  let state = storyModule.createInitialState({ laps: 1 }, ['Ana', 'Bia', 'Caio'], { random: seeded() });
  equal(lastLine(state), state.opener.text);
  state = storyModule.applyAction(state, { type: 'START' });
  for (const text of ['Um', 'Dois', 'Três']) {
    state = storyModule.applyAction(state, { type: 'READY' });
    equal(storyModule.applyAction(state, { type: 'WRITE', text: '   ' }), state, 'Empty line rejected.');
    state = storyModule.applyAction(state, { type: 'WRITE', text });
  }
  ok(storyModule.isFinished(state), 'Story should end.');
  equal(state.lines.map((line) => line.author).join(','), 'Ana,Bia,Caio');
});
