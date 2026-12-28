import test from 'node:test';
import { isEngineOnlineGame } from '../src/online/match/sync';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { gameRegistry, getGameById, isGameId, validateGamePlayers } from '../src/games/registry';
import { gameIds } from '../src/games/types';
import { hasOnlineGameAdapter } from '../src/games/online/registry';
import { cleanPlayerNames, hasPlayerName, parsePlayersParam, playersParam } from '../src/games/players';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

function routeFile(route: string) {
  return join(process.cwd(), 'src', 'app', `${route.slice(1)}.tsx`);
}

test('every game id has exactly one registry entry', () => {
  equal(new Set(gameRegistry.map((game) => game.id)).size, gameRegistry.length, 'Duplicate game id.');
  for (const id of gameIds) ok(gameRegistry.some((game) => game.id === id), `${id} is in gameIds but not in the registry.`);
  for (const game of gameRegistry) ok(isGameId(game.id), `${game.id} is in the registry but not in gameIds.`);
});

test('every game is complete enough to show and play', () => {
  for (const game of gameRegistry) {
    ok(game.name.trim() && game.shortName.trim() && game.description.trim(), `${game.id} needs name, shortName and description.`);
    ok(game.rules.length >= 2, `${game.id} needs at least 2 rules.`);
    ok(Number.isInteger(game.estimatedMinutes) && game.estimatedMinutes > 0, `${game.id} needs estimated minutes.`);
    ok(game.minPlayers >= 1, `${game.id} needs minPlayers >= 1.`);
    ok(!game.maxPlayers || game.maxPlayers >= game.minPlayers, `${game.id} has maxPlayers < minPlayers.`);
    ok(/^#[0-9A-Fa-f]{6}$/.test(game.color), `${game.id} color must be a #RRGGBB hex.`);
    ok(existsSync(routeFile(game.playRoute)), `${game.id} playRoute ${game.playRoute} has no screen in src/app.`);
    if (game.setupRoute !== '/setup') ok(existsSync(routeFile(game.setupRoute)), `${game.id} setupRoute has no screen.`);
    if (game.supportsOnline) ok(hasOnlineGameAdapter(game.id) || isEngineOnlineGame(game.id), `${game.id} supportsOnline but has no online mode.`);
  }
});

test('validateGamePlayers checks min, max, duplicates and game rules', () => {
  const nota = getGameById('nota');
  ok(validateGamePlayers(nota, ['A', 'B', 'C']), 'Too few players should fail.');
  ok(validateGamePlayers(nota, ['A', 'B', 'C', 'D', 'E']), 'Odd player count should fail for nota.');
  ok(validateGamePlayers(nota, ['Ana', 'ana ', 'C', 'D']), 'Duplicate names should fail.');
  equal(validateGamePlayers(nota, ['A', 'B', 'C', 'D']), undefined, 'Valid list should pass.');
  const contato = getGameById('contato');
  equal(validateGamePlayers(contato, ['A', 'B', 'C']), undefined, 'Contato with 3 players should pass.');
});

test('player helpers round-trip and clean names', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  equal(JSON.stringify(parsePlayersParam(playersParam(players))), JSON.stringify(players));
  equal(parsePlayersParam('not json').length, 0);
  equal(parsePlayersParam(undefined).length, 0);
  equal(JSON.stringify(cleanPlayerNames([' Ana ', '', 3, 'Bia'])), JSON.stringify(['Ana', 'Bia']));
  ok(hasPlayerName(players, ' ana'), 'hasPlayerName should ignore case and spaces.');
});
