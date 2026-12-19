import { distance } from 'fastest-levenshtein';

/**
 * Tolerant check for typed guesses, shared by every game where someone types an answer.
 * Case, accents, punctuation, spaces and a leading article never count; small typos pass.
 */

/** Lowercase, no accents, no punctuation, no leading article, single spaces. */
export function normalizeGuess(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(o|a|os|as|um|uma|the|el|la) /, '');
}

/** Letters someone can add, drop or swap to turn one text into the other. */
export function editDistance(a: string, b: string) {
  return distance(a, b);
}

/** Typos forgiven for an answer of this length: none up to 4 letters, 1 from 5, 2 from 9. */
export function allowedTypos(length: number) {
  if (length >= 9) return 2;
  return length >= 5 ? 1 : 0;
}

function digits(text: string) {
  return text.replace(/\D/g, '');
}

/** True when a typed guess is one of the accepted answers. `typos` lets a game be more or less strict. */
export function matchesGuess(accepted: readonly string[], text: string, typos: (length: number) => number = allowedTypos) {
  const guess = normalizeGuess(text);
  if (!guess) return false;
  const compactGuess = guess.replace(/\s/g, '');
  return accepted.some((option) => {
    const target = normalizeGuess(option);
    if (!target) return false;
    const compactTarget = target.replace(/\s/g, '');
    if (compactGuess === compactTarget) return true;
    // A different number is a different answer ("Toy Story 2" is not "Toy Story 3"), not a typo.
    if (digits(guess) !== digits(target)) return false;
    const allowed = typos(target.length);
    return allowed > 0 && Math.min(editDistance(guess, target), editDistance(compactGuess, compactTarget)) <= allowed;
  });
}
