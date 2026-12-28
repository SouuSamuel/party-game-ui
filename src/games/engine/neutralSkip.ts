import { drawItems, type RandomSource } from './types';

/** Store the next prompts in the serialized match, so all phones agree. */
export const NEUTRAL_RESERVE_LIMIT = 40;
export type Reserve<T> = { reserve?: T[]; skipped?: string[] };
export type NeutralSkip = { type: 'SKIP_CONTENT'; id: string };
export function plannedDeck<T extends {id: string}>(pool: readonly T[], count: number, random?: RandomSource, exclude?: readonly string[]) {
  const deck = drawItems(pool, Math.min(pool.length, count + NEUTRAL_RESERVE_LIMIT), random, exclude);
  return { items: deck.slice(0, count), reserve: deck.slice(count), skipped: [] as string[] };
}

/** An action identifies the item seen when tapped. Repeated or stale taps do nothing. */
export function replaceContent<T>(items: readonly T[], index: number, state: Reserve<T>, id: string, identify: (item: T) => string) {
  const current = items[index];
  if (!current || identify(current) !== id || !state.reserve?.length) return undefined;
  const [replacement, ...reserve] = state.reserve;
  if (!replacement || identify(replacement) === id) return undefined;
  const updated = [...items];
  updated[index] = replacement;
  return { items: updated, reserve, skipped: [...(state.skipped ?? []), id] };
}
