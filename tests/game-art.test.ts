import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gameIds } from '../src/games/types';

const root = process.cwd();

test('every game has its own artwork', () => {
  const artMap = readFileSync(join(root, 'src', 'games', 'art.ts'), 'utf8');
  for (const id of gameIds) {
    assert.ok(existsSync(join(root, 'assets', 'games', `${id}.png`)), `missing assets/games/${id}.png`);
    assert.ok(artMap.includes(`'${id}': require('../../assets/games/${id}.png')`), `missing ${id} in src/games/art.ts`);
  }
});
