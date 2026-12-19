import { equal, ok } from 'node:assert/strict';
import test from 'node:test';
import { allowedTypos, editDistance, matchesGuess, normalizeGuess } from '../src/utils/guess';

test('normalizing drops case, accents, punctuation and the leading article', () => {
  equal(normalizeGuess('  O JÚPITER!! '), 'jupiter');
  equal(normalizeGuess('Pão de Açúcar'), 'pao de acucar');
  equal(normalizeGuess('Lilo & Stitch'), 'lilo e stitch');
  equal(normalizeGuess('?!'), '');
});

test('small typos pass, and longer answers forgive more', () => {
  equal(editDistance('jupiter', 'jupter'), 1);
  equal(allowedTypos(4), 0);
  equal(allowedTypos(5), 1);
  equal(allowedTypos(9), 2);
  ok(matchesGuess(['Júpiter'], 'o jupter'));
  ok(matchesGuess(['Procurando Nemo'], 'procurano nemu'));
  ok(matchesGuess(['Homem-Aranha'], 'homemaranha'));
  ok(matchesGuess(['Monstros S.A.'], 'monstros sa'));
  ok(matchesGuess(['Lilo & Stitch'], 'lilo e stitch'));
  ok(matchesGuess(['Baleia-azul', 'baleia'], 'baleia'), 'any accepted answer counts');
});

test('wrong, short and empty guesses do not pass', () => {
  ok(!matchesGuess(['Júpiter'], 'saturno'));
  ok(!matchesGuess(['Sol'], 'sal'), 'short answers need every letter');
  ok(!matchesGuess(['Júpiter'], '   '));
  ok(!matchesGuess(['!!!'], '...'), 'an empty answer matches nothing');
});

test('a different number is a different answer', () => {
  ok(!matchesGuess(['Toy Story 3'], 'toy story 2'));
  ok(!matchesGuess(['Toy Story'], 'toy story 2'));
  ok(matchesGuess(['Toy Story 3'], 'toi story 3'));
});

test('a game can choose how strict it is', () => {
  ok(!matchesGuess(['Júpiter'], 'jupter', () => 0));
});
