import test from 'node:test';
import { addScore, addScores, ranking } from '../src/games/engine/scoreboard';
import { drawItems } from '../src/games/engine/types';
import { mostLikelyCategories, mostLikelyPrompts } from '../src/games/most-likely/content';
import { mostLikelyModule, finalRanking, mostVotedOverall, voteOptions, type MostLikelyState } from '../src/games/most-likely/state';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

const players = ['Ana', 'Bia', 'Caio', 'Duda'];

function start(overrides: Partial<{ rounds: number; mode: 'secret' | 'quick' }> = {}) {
  return mostLikelyModule.createInitialState(
    { rounds: overrides.rounds ?? 3, mode: overrides.mode ?? 'secret', categories: [] },
    players,
    { random: seeded() }
  );
}

function voteRound(state: MostLikelyState, targets: string[]) {
  let current = mostLikelyModule.applyAction(state, { type: 'START_VOTING' });
  for (const target of targets) {
    current = mostLikelyModule.applyAction(current, { type: 'READY' });
    current = mostLikelyModule.applyAction(current, { type: 'VOTE', target });
  }
  return current;
}

test('score ledger ignores repeated keys and ranks ties together', () => {
  let ledger = addScore([], { key: 'r0:Ana', playerId: 'Ana', points: 1 });
  ledger = addScore(ledger, { key: 'r0:Ana', playerId: 'Ana', points: 1 });
  ledger = addScores(ledger, [{ key: 'r0:Bia', playerId: 'Bia', points: 1 }]);
  const rows = ranking(ledger, ['Ana', 'Bia', 'Caio']);
  equal(rows[0].points, 1, 'Repeated key must not count twice.');
  equal(rows[0].position, 1);
  equal(rows[1].position, 1, 'Tied players share the position.');
  equal(rows[2].position, 3);
});

test('drawItems avoids excluded ids while there are fresh items', () => {
  const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const drawn = drawItems(pool, 2, seeded(), ['a']);
  ok(drawn.every((item) => item.id !== 'a'), 'Excluded item drawn while fresh ones remained.');
  equal(drawItems(pool, 3, seeded(), ['a', 'b']).length, 3, 'Falls back to repeats when needed.');
});

test('prompt bank is large, unique and covers every category', () => {
  ok(mostLikelyPrompts.length >= 200, `Expected at least 200 prompts, got ${mostLikelyPrompts.length}.`);
  equal(new Set(mostLikelyPrompts.map((prompt) => prompt.text.toLowerCase())).size, mostLikelyPrompts.length, 'Duplicate prompt text.');
  for (const category of mostLikelyCategories) {
    const count = mostLikelyPrompts.filter((prompt) => prompt.category === category.id).length;
    ok(count >= 40, `${category.id} needs at least 40 prompts, has ${count}.`);
  }
});

test('secret round: votes, majority point and next round', () => {
  let state = start();
  equal(state.prompts.length, 3);
  equal(state.phase, 'intro');
  // Ana->Bia, Bia->Caio, Caio->Bia, Duda->Bia: Bia leads with 3.
  state = voteRound(state, ['Bia', 'Caio', 'Bia', 'Bia']);
  equal(state.phase, 'reveal');
  const result = state.history[0];
  equal(result.counts.Bia, 3);
  equal(result.leaders.join(','), 'Bia');
  equal(result.matchedMajority.sort().join(','), 'Ana,Caio,Duda');
  const rows = finalRanking(state);
  equal(rows.find((row) => row.playerId === 'Bia')?.points, 0, 'Voting off-majority scores nothing.');
  equal(rows.find((row) => row.playerId === 'Ana')?.points, 1);
  state = mostLikelyModule.applyAction(state, { type: 'NEXT' });
  equal(state.phase, 'intro');
  equal(state.round, 1);
  equal(Object.keys(state.votes).length, 0, 'Votes reset between rounds.');
});

test('a player cannot vote for themselves or vote twice', () => {
  let state = mostLikelyModule.applyAction(start(), { type: 'START_VOTING' });
  state = mostLikelyModule.applyAction(state, { type: 'READY' });
  ok(!voteOptions(state).includes('Ana'), 'Voter must not appear as an option.');
  const same = mostLikelyModule.applyAction(state, { type: 'VOTE', target: 'Ana' });
  equal(same, state, 'Self vote must be ignored.');
  const voted = mostLikelyModule.applyAction(state, { type: 'VOTE', target: 'Bia' });
  equal(voted.phase, 'handoff');
  equal(mostLikelyModule.applyAction(voted, { type: 'VOTE', target: 'Caio' }), voted, 'Vote during handoff must be ignored.');
});

test('match ends after the configured rounds and reports the most voted', () => {
  let state = start({ rounds: 2 });
  state = voteRound(state, ['Bia', 'Ana', 'Bia', 'Bia']);
  state = mostLikelyModule.applyAction(state, { type: 'NEXT' });
  state = voteRound(state, ['Caio', 'Caio', 'Ana', 'Caio']);
  state = mostLikelyModule.applyAction(state, { type: 'NEXT' });
  ok(mostLikelyModule.isFinished(state), 'Match should be finished.');
  const mostVoted = mostVotedOverall(state);
  equal(mostVoted.players.join(','), 'Bia,Caio');
  equal(mostVoted.votes, 3);
});

test('quick mode only walks through prompts', () => {
  let state = start({ mode: 'quick', rounds: 2 });
  state = mostLikelyModule.applyAction(state, { type: 'START_VOTING' });
  equal(state.round, 1);
  equal(state.phase, 'intro');
  state = mostLikelyModule.applyAction(state, { type: 'START_VOTING' });
  ok(mostLikelyModule.isFinished(state), 'Quick mode should finish after the last prompt.');
  equal(state.ledger.length, 0, 'Quick mode has no score.');
});

test('rounds are capped by the prompts available and play again avoids repeats', () => {
  const big = mostLikelyModule.createInitialState({ rounds: 999, mode: 'secret', categories: ['caos'] }, players, { random: seeded() });
  equal(big.prompts.length, mostLikelyPrompts.filter((prompt) => prompt.category === 'caos').length);
  const first = start({ rounds: 5 });
  const used = mostLikelyModule.usedContentIds?.(first) ?? [];
  const second = mostLikelyModule.createInitialState({ rounds: 5, mode: 'secret', categories: [] }, players, { random: seeded(99), excludeContentIds: used });
  ok(second.prompts.every((prompt) => !used.includes(prompt.id)), 'Play again repeated a prompt.');
});
