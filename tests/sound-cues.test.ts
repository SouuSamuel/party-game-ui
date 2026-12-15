import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { countdownTick, effectVolume, parseSoundVolume, soundEffects, soundVolumes } from '../src/utils/soundCues';

const root = process.cwd();

test('countdown ticks only in the last 5 seconds, sharper on 3, 2, 1', () => {
  assert.equal(countdownTick(10), undefined);
  assert.equal(countdownTick(6), undefined);
  assert.equal(countdownTick(5), 'tick');
  assert.equal(countdownTick(4), 'tick');
  assert.equal(countdownTick(3), 'tickFinal');
  assert.equal(countdownTick(1), 'tickFinal');
  assert.equal(countdownTick(0), undefined);
});

test('volume preference falls back to medium', () => {
  assert.equal(parseSoundVolume(null), 'medium');
  assert.equal(parseSoundVolume('loud'), 'medium');
  assert.equal(parseSoundVolume('low'), 'low');
});

test('every effect has a volume between 0 and 1 that grows with the setting', () => {
  for (const effect of soundEffects) {
    const levels = soundVolumes.map((volume) => effectVolume(effect, volume));
    for (const level of levels) assert.ok(level > 0 && level <= 1, `${effect} ${level}`);
    assert.ok(levels[0] < levels[1] && levels[1] < levels[2], effect);
  }
});

test('every sound effect has a WAV file that the player loads', () => {
  const player = readFileSync(join(root, 'src', 'utils', 'audio.ts'), 'utf8');
  for (const effect of soundEffects) {
    const file = join(root, 'assets', 'sounds', `${effect}.wav`);
    assert.ok(existsSync(file), `missing assets/sounds/${effect}.wav`);
    assert.equal(readFileSync(file).subarray(0, 4).toString('ascii'), 'RIFF', effect);
    assert.ok(player.includes(`${effect}: require('../../assets/sounds/${effect}.wav')`), `audio.ts does not load ${effect}`);
  }
});
