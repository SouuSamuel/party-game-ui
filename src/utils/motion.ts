/**
 * Pure motion rules (timings, orders, positions), kept apart from React Native so they can be tested.
 * The components in src/components/motion.tsx use them.
 */

/** Durations in ms. Short on purpose: motion should feel quick, never make anyone wait. */
export const durations = {
  press: 90,
  enter: 320,
  stagger: 55,
  morph: 380,
  flip: 200,
  podiumStep: 520,
  countUp: 600
} as const;

/** Spring for things that settle with a small bounce (cards, buttons, podium). */
export const bouncy = { speed: 16, bounciness: 9 } as const;

/** Delay for the item at `index` in a cascade. Stops growing after `max` items so long lists do not lag. */
export function staggerDelay(index: number, step: number = durations.stagger, max = 8) {
  return Math.max(0, Math.min(index, max)) * step;
}

/** Milliseconds until the countdown shown in whole seconds changes (at least 16 ms). */
export function msUntilNextSecond(endsAt: number, now: number) {
  const left = endsAt - now;
  if (left <= 0) return 0;
  const rest = left % 1000;
  return Math.max(16, rest === 0 ? 1000 : rest);
}

/** Share of the time left, from 1 (just started) to 0 (over). */
export function timeRatio(endsAt: number, now: number, totalSeconds: number) {
  if (totalSeconds <= 0) return 0;
  return Math.max(0, Math.min(1, (endsAt - now) / (totalSeconds * 1000)));
}

type ScoreRow = { playerId: string; points: number };

/**
 * Index each player had in the list before this round's points (`gained`) were added.
 * Rows come sorted by the current score; ties keep their current order.
 */
export function previousOrder(rows: readonly ScoreRow[], gained: Record<string, number> = {}) {
  const before = rows
    .map((row, index) => ({ id: row.playerId, points: row.points - (gained[row.playerId] ?? 0), index }))
    .sort((a, b) => b.points - a.points || a.index - b.index);
  const order: Record<string, number> = {};
  before.forEach((row, index) => {
    order[row.id] = index;
  });
  return order;
}

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * Transform that makes a view laid out at `to` look like it sits at `from` (scale from its center).
 * Animate each value back to identity (0 / 1) to move the view from `from` to `to`.
 */
export function morphFrom(from: Rect, to: Rect) {
  const scaleX = to.width > 0 ? from.width / to.width : 1;
  const scaleY = to.height > 0 ? from.height / to.height : 1;
  return {
    translateX: from.x + from.width / 2 - (to.x + to.width / 2),
    translateY: from.y + from.height / 2 - (to.y + to.height / 2),
    scaleX,
    scaleY
  };
}

export type ConfettiPiece = {
  x: number;
  drift: number;
  delay: number;
  duration: number;
  spin: number;
  width: number;
  height: number;
  color: number;
};

/** Small deterministic random generator, so confetti looks the same in tests and in the app. */
function random(seed: number) {
  let value = seed >>> 0 || 1;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** Confetti pieces spread over `width`. `colors` is how many colors the caller will cycle through. */
export function confettiPieces(count: number, width: number, colors: number, seed = 7): ConfettiPiece[] {
  const next = random(seed);
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    const wide = next() > 0.5;
    return {
      x: Math.round(next() * width),
      drift: Math.round((next() - 0.5) * 80),
      delay: Math.round(next() * 350),
      duration: Math.round(1400 + next() * 900),
      spin: Math.round((next() - 0.5) * 1440),
      width: wide ? 8 : 5,
      height: wide ? 12 : 8,
      color: index % Math.max(1, colors)
    };
  });
}
