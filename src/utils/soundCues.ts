/**
 * Pure rules for the app's sound effects (no audio code here, so tests can run in Node).
 * The audio player lives in ./audio.ts.
 */
export const soundEffects = ['tap', 'select', 'start', 'correct', 'wrong', 'tick', 'tickFinal', 'timeUp', 'turn', 'reveal', 'victory', 'splash'] as const;
export type SoundEffect = (typeof soundEffects)[number];

export const soundVolumes = ['low', 'medium', 'high'] as const;
export type SoundVolume = (typeof soundVolumes)[number];
export const DEFAULT_SOUND_VOLUME: SoundVolume = 'medium';

export const volumeLabels: Record<SoundVolume, string> = { low: 'Baixo', medium: 'Médio', high: 'Alto' };
const volumeLevels: Record<SoundVolume, number> = { low: 0.25, medium: 0.5, high: 0.8 };

/** Per-effect mix, so a tap never sounds louder than a victory. */
const effectGain: Record<SoundEffect, number> = {
  tap: 0.55,
  select: 0.7,
  start: 0.85,
  correct: 0.9,
  wrong: 0.85,
  tick: 0.6,
  tickFinal: 0.75,
  timeUp: 0.95,
  turn: 0.75,
  reveal: 0.9,
  victory: 1,
  splash: 0.7,
};

export function parseSoundVolume(value: string | null | undefined): SoundVolume {
  return soundVolumes.includes(value as SoundVolume) ? (value as SoundVolume) : DEFAULT_SOUND_VOLUME;
}

/** Final playback volume (0..1) for an effect at the chosen app volume. */
export function effectVolume(effect: SoundEffect, volume: SoundVolume) {
  return Math.round(effectGain[effect] * volumeLevels[volume] * 100) / 100;
}

/** Seconds at which the countdown ticks: the last 5, with a sharper tick on 3, 2, 1. */
export const TICK_FROM_SECONDS = 5;
export function countdownTick(secondsLeft: number): SoundEffect | undefined {
  if (secondsLeft <= 0 || secondsLeft > TICK_FROM_SECONDS) return undefined;
  return secondsLeft <= 3 ? 'tickFinal' : 'tick';
}
