/**
 * Contract for a game built on the shared engine.
 * The rules are pure functions (no React, no Firebase), so the same module can run
 * on one phone (local transport) and, later, online (host applies the actions).
 */
export type RandomSource = () => number;

/**
 * Who plays the current step when every player has their own phone (online).
 * Names are players or group names ("Ana & Bruno"). Offline this is ignored.
 * - actors: only these players can act now (undefined = anyone).
 * - hiddenFrom: players who must not see the screen now ('non-actors' = everyone except the actors).
 * - waitTitle / waitText: shown to players who can't see the screen (default title: "Vez de ...").
 */
export type TurnGate = {
  actors?: string[];
  hiddenFrom?: string[] | 'non-actors';
  waitTitle?: string;
  waitText?: string;
};

export type GameModule<TState, TAction, TConfig> = {
  createInitialState: (config: TConfig, players: readonly string[], options?: { random?: RandomSource; excludeContentIds?: readonly string[] }) => TState;
  applyAction: (state: TState, action: TAction) => TState;
  isFinished: (state: TState) => boolean;
  /** Content ids used by this match, so "play again" can avoid repeating them. */
  usedContentIds?: (state: TState) => string[];
  /** Online only: who acts and who can't look at this step. Undefined = shared screen, anyone acts. */
  turn?: (state: TState) => TurnGate | undefined;
  /**
   * Online only: true for actions that stay valid when somebody else acted at the same moment
   * (players acting in parallel). They run on the newest state instead of being refused as stale,
   * so the rules themselves must ignore repeated taps.
   */
  isParallel?: (action: TAction) => boolean;
};

/** Splits a group name made by teamName ("Ana, Bia & Caio") back into its members. */
export function unitMembers(unit: string): string[] {
  return unit.split(/, | & /).map((name) => name.trim()).filter(Boolean);
}

/** True when `player` is `unit` or one of its members. */
export function isInUnit(unit: string, player: string) {
  if (unit === player) return true;
  return unitMembers(unit).includes(player);
}

export function isActor(gate: TurnGate | undefined, player: string) {
  if (!gate?.actors) return true;
  return gate.actors.some((unit) => isInUnit(unit, player));
}

export function isHiddenFrom(gate: TurnGate | undefined, player: string) {
  if (!gate?.hiddenFrom) return false;
  if (gate.hiddenFrom === 'non-actors') return !isActor(gate, player);
  return gate.hiddenFrom.some((unit) => isInUnit(unit, player));
}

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
