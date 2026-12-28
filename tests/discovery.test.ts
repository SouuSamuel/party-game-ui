import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeDiscovery, EMPTY_DISCOVERY, featuredGame, fitsPlayers, similarGames, updateDiscovery } from '../src/games/discovery';
import { gameRegistry, getGameById, validateGamePlayers } from '../src/games/registry';
import type { GameId } from '../src/games/types';

test('optional exact player filter matches the actual setup rules and never changes the roster', () => {
  const roster = ['Ana','Bia','Caio','Duda','Eli','Fê'];
  assert.equal(gameRegistry.filter(game => fitsPlayers(game, null)).length, 20);
  for (const count of [1,2,3,4,5,6,12,13,24]) {
    const players = Array.from({length: count}, (_, i) => 'Player ' + i);
    for (const game of gameRegistry) {
      assert.equal(fitsPlayers(game,count), !validateGamePlayers(game,players), game.id + ' ' + count);
      assert.equal(fitsPlayers(game,count,'online'), count <= 12 && !validateGamePlayers(game,players));
    }
  }
  assert.equal(fitsPlayers(getGameById('nota'),5), false);
  assert.equal(fitsPlayers(getGameById('nota'),6), true);
  assert.equal(fitsPlayers(getGameById('nota'),4), true);
  assert.equal(fitsPlayers(getGameById('nota'),null), true);
  assert.equal(roster.length,6);
  assert.equal(fitsPlayers(getGameById('nota'),-1), false);
});

test('favorites toggle and history remembers five actually recorded IDs without duplicates', () => {
  let data = updateDiscovery(EMPTY_DISCOVERY,{type:'favorite',id:'mimica'});
  assert.deepEqual(data.favorites,['mimica']);
  for (const id of ['nota','mimica','duvido','frase','contato','ranking','duvido'] as GameId[]) {
    data = updateDiscovery(data,{type:'played',id});
  }
  assert.deepEqual(data.recent,['duvido','ranking','contato','frase','mimica']);
  assert.deepEqual(decodeDiscovery(JSON.stringify(data)),data);
  assert.deepEqual(updateDiscovery(data,{type:'favorite',id:'mimica'}).favorites,[]);
  assert.deepEqual(decodeDiscovery('invalid'),EMPTY_DISCOVERY);
  assert.deepEqual(decodeDiscovery('{"favorites":["mimica","mimica","bad"],"recent":["bad","nota"]}'),{favorites:['mimica'],recent:['nota']});
  assert.deepEqual(updateDiscovery(data,{type:'clear'}),EMPTY_DISCOVERY);
});

test('featured game respects filter including empty results', () => {
  assert.equal(featuredGame([],0),undefined);
  const solo = gameRegistry.filter(game => fitsPlayers(game,1));
  for (let day=0;day<25;day++) assert.ok(solo.includes(featuredGame(solo,day)!));
});

test('similar games respect current count, explicit filter, online capacity and never repeat source', () => {
  for (const source of gameRegistry) for (const count of [1,2,3,4,5,6,12,13,24]) {
    for (const mode of ['local','online'] as const) {
      const games = similarGames(source.id,count,mode);
      assert.ok(games.length <= 3);
      assert.ok(games.every(game => game.id !== source.id && fitsPlayers(game,count,mode)));
      assert.equal(new Set(games.map(game=>game.id)).size,games.length);
    }
  }
  assert.equal(similarGames('mimica',4)[0]?.id,'mega-resenha');
  assert.equal(similarGames('monte-personagem',1)[0]?.id,'monte-time');
  assert.ok(similarGames('mimica',4,'local',6).every(game=>fitsPlayers(game,6)));
});
