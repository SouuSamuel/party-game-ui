import { matchesGuess, normalizeGuess } from '../../utils/guess';
import type { EmojiGuessItem } from './state';

/** Only letters and digits, so "Monstros S.A.", "monstros s a" and "MONSTROS SA" are the same text. */
function compact(text: string) {
  return normalizeGuess(text).replace(/\s/g, '');
}

/** Titles are longer than quiz answers, so they forgive a little more. */
function titleTypos(length: number) {
  if (length >= 16) return 3;
  if (length >= 8) return 2;
  return length >= 4 ? 1 : 0;
}

/** The title, its accepted names and, for "Nome: subtítulo" or "Nome (extra)", each part alone. */
export function acceptedNames(item: Pick<EmojiGuessItem, 'answer' | 'accept'>) {
  const parts = /[:(]/.test(item.answer) ? item.answer.split(/[:()]/) : [];
  return [item.answer, ...parts, ...(item.accept ?? [])].filter((name) => compact(name).length > 0);
}

/** True when a typed guess is the title, ignoring case, accents, punctuation, spaces and small typos. */
export function isRightTitle(item: Pick<EmojiGuessItem, 'answer' | 'accept'>, text: string) {
  return matchesGuess(acceptedNames(item).map(compact), compact(text), titleTypos);
}
