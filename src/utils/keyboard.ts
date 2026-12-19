// Pure math for KeyboardScroll (kept apart so tests run without React Native).

/** Space kept under the focused field, so the button right below it (e.g. "Chutar") also shows. */
export const KEYBOARD_REVEAL_EXTRA = 72;
const EDGE = 12;

/**
 * How far to scroll so the focused field sits just above the keyboard.
 * Positive scrolls down. Never pushes the field's top out of view.
 */
export function revealDelta(input: { top: number; bottom: number }, visible: { top: number; bottom: number }, extra = KEYBOARD_REVEAL_EXTRA) {
  const top = visible.top + EDGE;
  const bottom = visible.bottom - EDGE;
  if (input.top < top) return input.top - top;
  const wanted = input.bottom + extra - bottom;
  if (wanted <= 0) return 0;
  return Math.min(wanted, input.top - top);
}

/**
 * Where the keyboard starts, in the same coordinates as measureInWindow. On Android the keyboard
 * event counts from the top of the screen, but measureInWindow counts from below the status bar.
 */
export function keyboardTopInWindow(screenY: number, statusBarHeight = 0) {
  return screenY - statusBarHeight;
}

/** Bottom space needed so a view ending at `viewBottom` is not covered by a keyboard starting at `keyboardTop`. */
export function keyboardOverlap(viewBottom: number, keyboardTop: number) {
  return Math.max(0, Math.round(viewBottom - keyboardTop));
}
