import { editDistance, normalizeGuess } from '../hidden-question/state';
import type { EmojiGuessItem } from './state';

/** Only letters and digits, so "Monstros S.A.", "monstros s a" and "MONSTROS SA" are the same text. */
function compact(text: string) {
  return normalizeGuess(text.replace(/&/g, ' e ')).replace(/\s/g, '');
}

function digits(text: string) {
  return text.replace(/\D/g, '');
}

function allowedTypos(length: number) {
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
  const guess = compact(text);
  if (!guess) return false;
  return acceptedNames(item).some((name) => {
    const target = compact(name);
    if (guess === target) return true;
    // A different number is a different title ("Round 6" is not "Round 7"), not a typo.
    if (digits(guess) !== digits(target)) return false;
    return editDistance(guess, target) <= allowedTypos(target.length);
  });
}
