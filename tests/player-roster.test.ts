import test from 'node:test';
import { avatarStack, playerColorIndex, rosterSummary } from '../src/games/players';

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

test('roster summary text', () => {
  equal(rosterSummary([]), 'Ninguém ainda');
  equal(rosterSummary(['Ana']), 'Ana');
  equal(rosterSummary(['Ana', 'Bia']), 'Ana e Bia');
  equal(rosterSummary(['Ana', 'Bia', 'Caio']), 'Ana, Bia e Caio');
  equal(rosterSummary(['Ana', 'Bia', 'Caio', 'Duda', 'Léo']), 'Ana, Bia e mais 3');
});

test('avatar stack shows five and counts the rest', () => {
  const players = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  equal(avatarStack(players).shown.length, 5);
  equal(avatarStack(players).extra, 2);
  equal(avatarStack(['A', 'B']).extra, 0);
});

test('each name keeps its avatar color', () => {
  equal(playerColorIndex('Ana', 7), playerColorIndex(' ana ', 7), 'Case and spaces do not change the color.');
  for (const name of ['Ana', 'Bia', 'Caio', 'João', 'Zé']) {
    const index = playerColorIndex(name, 7);
    equal(index >= 0 && index < 7, true, name);
  }
  equal(playerColorIndex('Ana', 0), 0);
});
