/**
 * Contract for a game built on the shared engine.
 * The rules are pure functions (no React, no Firebase), so the same module can run
 * on one phone (local transport) and, later, online (host applies the actions).
 */
export type RandomSource = () => number;

export type GameModule<TState, TAction, TConfig> = {
  createInitialState: (config: TConfig, players: readonly string[], options?: { random?: RandomSource; excludeContentIds?: readonly string[] }) => TState;
  applyAction: (state: TState, action: TAction) => TState;
  isFinished: (state: TState) => boolean;
  /** Content ids used by this match, so "play again" can avoid repeating them. */
  usedContentIds?: (state: TState) => string[];
};

/** Fisher-Yates shuffle with an injectable random source (tests pass a fixed one). */
export function shuffleWith<T>(items: readonly T[], random: RandomSource = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

/** Draws `count` items, preferring ones not in `exclude`; falls back to repeats only when needed. */
export function drawItems<T extends { id: string }>(pool: readonly T[], count: number, random: RandomSource = Math.random, exclude: readonly string[] = []): T[] {
  const blocked = new Set(exclude);
  const fresh = shuffleWith(pool.filter((item) => !blocked.has(item.id)), random);
  if (fresh.length >= count) return fresh.slice(0, count);
  const repeats = shuffleWith(pool.filter((item) => blocked.has(item.id)), random);
  return [...fresh, ...repeats].slice(0, count);
}
