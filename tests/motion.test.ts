import test from 'node:test';
import assert from 'node:assert/strict';
import { confettiPieces, morphFrom, msUntilNextSecond, previousOrder, staggerDelay, timeRatio } from '../src/utils/motion';

test('cascade delay grows per item and stops after the cap', () => {
  assert.equal(staggerDelay(0), 0);
  assert.equal(staggerDelay(2, 50), 100);
  assert.equal(staggerDelay(30, 50, 8), 400);
  assert.equal(staggerDelay(-3, 50), 0);
});

test('countdown re-renders exactly when the shown second changes', () => {
  assert.equal(msUntilNextSecond(10_000, 0), 1000);
  assert.equal(msUntilNextSecond(10_000, 9_250), 750);
  assert.equal(msUntilNextSecond(10_000, 9_999), 16);
  assert.equal(msUntilNextSecond(10_000, 10_000), 0);
  assert.equal(msUntilNextSecond(10_000, 12_000), 0);
});

test('time ratio goes from 1 to 0 and stays inside the range', () => {
  assert.equal(timeRatio(60_000, 0, 60), 1);
  assert.equal(timeRatio(60_000, 30_000, 60), 0.5);
  assert.equal(timeRatio(60_000, 90_000, 60), 0);
  assert.equal(timeRatio(60_000, -10_000, 60), 1);
  assert.equal(timeRatio(1, 0, 0), 0);
});

test('previous order undoes the points just gained', () => {
  const rows = [
    { playerId: 'Caio', points: 10 },
    { playerId: 'Ana', points: 9 },
    { playerId: 'Bia', points: 7 }
  ];
  assert.deepEqual(previousOrder(rows, { Caio: 4 }), { Ana: 0, Bia: 1, Caio: 2 });
  assert.deepEqual(previousOrder(rows), { Caio: 0, Ana: 1, Bia: 2 });
});

test('previous order keeps tied players in their current order', () => {
  const rows = [
    { playerId: 'Ana', points: 5 },
    { playerId: 'Bia', points: 5 }
  ];
  assert.deepEqual(previousOrder(rows, { Ana: 0 }), { Ana: 0, Bia: 1 });
});

test('morph starts on the card and ends at identity on the target', () => {
  const card = { x: 20, y: 300, width: 156, height: 117 };
  const target = { x: 24, y: 60, width: 312, height: 234 };
  const start = morphFrom(card, target);
  assert.equal(start.scaleX, 0.5);
  assert.equal(start.scaleY, 0.5);
  assert.equal(start.translateX, 20 + 78 - (24 + 156));
  assert.equal(start.translateY, 300 + 58.5 - (60 + 117));
  assert.deepEqual(morphFrom(target, target), { translateX: 0, translateY: 0, scaleX: 1, scaleY: 1 });
});

test('confetti is deterministic and stays inside the width', () => {
  const first = confettiPieces(40, 360, 6);
  assert.deepEqual(first, confettiPieces(40, 360, 6));
  assert.equal(first.length, 40);
  for (const piece of first) {
    assert.ok(piece.x >= 0 && piece.x <= 360);
    assert.ok(piece.color >= 0 && piece.color < 6);
    assert.ok(piece.duration >= 1400 && piece.duration <= 2300);
  }
  assert.deepEqual(confettiPieces(0, 360, 6), []);
});
