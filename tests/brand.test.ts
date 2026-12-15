import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { introSlides } from '../src/data/intro';
import { gameIds } from '../src/games/types';
import { themeNames } from '../src/styles/theme';

const root = process.cwd();

test('the intro only shows games that exist', () => {
  assert.ok(introSlides.length >= 3);
  for (const slide of introSlides) {
    assert.ok((gameIds as readonly string[]).includes(slide.game), `unknown game ${slide.game}`);
    assert.ok(slide.text.trim().length > 0);
  }
});

test('the logo has both versions for every accent color', () => {
  const brand = readFileSync(join(root, 'src', 'components', 'brand.tsx'), 'utf8');
  for (const name of themeNames) {
    for (const file of [`mark-${name}.png`, `mark-${name}-on-accent.png`]) {
      assert.ok(existsSync(join(root, 'assets', 'brand', file)), `missing assets/brand/${file}`);
      assert.ok(brand.includes(`require('../../assets/brand/${file}')`), `${file} not used in brand.tsx`);
    }
  }
});
