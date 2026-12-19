import test from 'node:test';
import assert from 'node:assert/strict';
import { matchFieldUpdates } from '../src/online/firebase/roomService';
import { applyMutation, emptyMatch, sameMatch } from '../src/online/match/sync';

test('a tap sends only the match fields that changed, plus seq and recent', () => {
  const before = { ...emptyMatch('mais-provavel'), stateJson: '{"n":1}', usedIds: ['a', 'b'] };
  const result = applyMutation(before, 'ana', 0, () => ({ stateJson: '{"n":2}' }));
  assert.equal(result.status, 'committed');
  if (result.status !== 'committed') return;
  const updates = matchFieldUpdates(before, result.match);
  assert.deepEqual(Object.keys(updates).sort(), ['match.recent', 'match.seq', 'match.stateJson']);
  assert.equal(updates['match.seq'], 1);
});

test('the same match data counts as unchanged, so presence updates do not redraw the game', () => {
  const a = { ...emptyMatch('mais-provavel'), seq: 4, stateJson: '{"n":4}', choices: { mode: 'x' } };
  assert.equal(sameMatch(a, { ...a, choices: { mode: 'x' }, usedIds: [...a.usedIds] }), true);
  assert.equal(sameMatch(a, { ...a, seq: 5, stateJson: '{"n":5}' }), false);
  assert.equal(sameMatch(a, { ...a, gameId: 'ranking' }), false);
});
