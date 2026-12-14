import test from 'node:test';
import { deepStrictEqual, ok, strictEqual } from 'node:assert/strict';
import { contactWords, impostorWords, phraseCutBank } from '../src/data/wordBank';
import { nextWord } from '../src/games/phrase-cut/onlineAdapter';
import { createDeck } from '../src/utils/gameUtils';

function normalize(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function duplicates(values: string[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = normalize(value);
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

test('word banks have no repeated words inside each game', () => {
  deepStrictEqual(duplicates(contactWords), []);
  deepStrictEqual(duplicates(impostorWords.map((entry) => entry.word)), []);
  deepStrictEqual(duplicates(phraseCutBank.flatMap((group) => group.words)), []);
});

test('word banks are big enough to avoid repetition', () => {
  ok(contactWords.length >= 100, `Contato: ${contactWords.length}`);
  ok(impostorWords.length >= 200, `Impostor: ${impostorWords.length}`);
  for (const group of phraseCutBank) {
    ok(group.words.length >= 20, `Frase Cortada/${group.category}: ${group.words.length}`);
  }
});

test('contato words are single common words', () => {
  for (const word of contactWords) {
    ok(!word.includes(' '), `Contato sem espaço: ${word}`);
    ok(word.length >= 5 && word.length <= 15, `Contato tamanho: ${word}`);
    strictEqual(word, word.toLowerCase(), `Contato sem nome próprio: ${word}`);
  }
});

test('impostor hint only reveals the category', () => {
  for (const entry of impostorWords) {
    ok(!normalize(entry.hint).includes(normalize(entry.word)), `Dica entrega a palavra: ${entry.word}`);
  }
});

test('deck gives every item once before repeating', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  const draw = createDeck(items);
  const firstRound = items.map(() => draw());
  deepStrictEqual([...firstRound].sort(), items);
});

test('online phrase cut never repeats an excluded word', () => {
  const all = phraseCutBank.flatMap((group) => group.words);
  const exclude = all.slice(1);
  strictEqual(nextWord(exclude).word, all[0]);
});
