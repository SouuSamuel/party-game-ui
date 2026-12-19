import test from 'node:test';
import { KEYBOARD_REVEAL_EXTRA, keyboardOverlap, keyboardTopInWindow, revealDelta } from '../src/utils/keyboard';

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

test('keyboard overlap only counts the covered part', () => {
  equal(keyboardOverlap(800, 500), 300, 'keyboard covers the bottom 300');
  equal(keyboardOverlap(480, 500), 0, 'page already ends above the keyboard');
});

test('the status bar does not hide part of the covered area', () => {
  // Pixel 5: the page ends at 777 (measured from below a 49 tall status bar) and the keyboard starts at 548 on the screen.
  equal(keyboardOverlap(777, keyboardTopInWindow(548, 49)), 278, 'covers 49 more than without the status bar');
  equal(keyboardTopInWindow(548), 548, 'iOS: same coordinates');
});

test('field hidden by the keyboard scrolls up to sit above it with room for the button', () => {
  const visible = { top: 0, bottom: 500 };
  const delta = revealDelta({ top: 600, bottom: 656 }, visible);
  equal(delta, 656 + KEYBOARD_REVEAL_EXTRA - (500 - 12), 'scrolls field + button into view');
});

test('field already visible does not move', () => {
  equal(revealDelta({ top: 200, bottom: 256 }, { top: 0, bottom: 500 }), 0);
});

test('never pushes the field top out of view on a short screen', () => {
  const delta = revealDelta({ top: 100, bottom: 156 }, { top: 0, bottom: 150 });
  equal(delta, 100 - 12, 'field top stays at the top edge');
});

test('field above the visible area scrolls back down to it', () => {
  equal(revealDelta({ top: -40, bottom: 16 }, { top: 0, bottom: 500 }), -52);
});
