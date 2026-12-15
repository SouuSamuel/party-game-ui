import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import { DEFAULT_SOUND_VOLUME, effectVolume, parseSoundVolume, type SoundEffect, type SoundVolume } from './soundCues';

export type { SoundEffect, SoundVolume } from './soundCues';

/**
 * App sound effects ("Arcade" set). The sounds are original, synthesized for GroupGames
 * (source: assets/sounds/src/synth.py), so they are free to use. Each sound is loaded once
 * and replayed, so taps and ticks start without delay. Audio must never break a round:
 * every call here swallows errors.
 */
const sources: Record<SoundEffect, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  select: require('../../assets/sounds/select.wav'),
  start: require('../../assets/sounds/start.wav'),
  correct: require('../../assets/sounds/correct.wav'),
  wrong: require('../../assets/sounds/wrong.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  tickFinal: require('../../assets/sounds/tickFinal.wav'),
  timeUp: require('../../assets/sounds/timeUp.wav'),
  turn: require('../../assets/sounds/turn.wav'),
  reveal: require('../../assets/sounds/reveal.wav'),
  victory: require('../../assets/sounds/victory.wav'),
  splash: require('../../assets/sounds/splash.wav'),
};

const SOUND_ENABLED_KEY = '@hangout:sound-enabled';
const SOUND_VOLUME_KEY = '@hangout:sound-volume';

let soundEnabled = true;
let soundVolume: SoundVolume = DEFAULT_SOUND_VOLUME;
let initialized: Promise<void> | null = null;
let audioReady = false;
/** True while something else owns the speaker (a song snippet in Adivinhe a Música). */
let suspended = false;

type LoadedSound = Awaited<ReturnType<typeof Audio.Sound.createAsync>>['sound'];
const loaded = new Map<SoundEffect, Promise<LoadedSound>>();

function init() {
  initialized ??= (async () => {
    try {
      const [enabled, volume] = await Promise.all([AsyncStorage.getItem(SOUND_ENABLED_KEY), AsyncStorage.getItem(SOUND_VOLUME_KEY)]);
      soundEnabled = enabled === null ? true : enabled === 'true';
      soundVolume = parseSoundVolume(volume);
    } catch {
      // Keep the defaults.
    }
  })();
  return initialized;
}

export async function initAudioPreference() {
  await init();
  return soundEnabled;
}

export async function getSoundEnabled() {
  await init();
  return soundEnabled;
}

export async function setSoundEnabled(enabled: boolean) {
  await init();
  soundEnabled = enabled;
  await AsyncStorage.setItem(SOUND_ENABLED_KEY, String(enabled)).catch(() => undefined);
}

export async function getSoundVolume() {
  await init();
  return soundVolume;
}

export async function setSoundVolume(volume: SoundVolume) {
  await init();
  soundVolume = volume;
  await AsyncStorage.setItem(SOUND_VOLUME_KEY, volume).catch(() => undefined);
}

/** Mutes effects while a song snippet plays, so they never talk over the music. */
export function setEffectsSuspended(value: boolean) {
  suspended = value;
}

async function prepareAudio() {
  if (audioReady) return;
  await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false, shouldDuckAndroid: true });
  audioReady = true;
}

function load(effect: SoundEffect) {
  let sound = loaded.get(effect);
  if (!sound) {
    sound = Audio.Sound.createAsync(sources[effect], { shouldPlay: false }).then((created) => created.sound);
    sound.catch(() => loaded.delete(effect));
    loaded.set(effect, sound);
  }
  return sound;
}

/** Loads the short sounds ahead of time so the first tap is not silent. */
export async function preloadSoundEffects() {
  try {
    await init();
    if (!soundEnabled) return;
    await prepareAudio();
    await Promise.all((['tap', 'select', 'tick', 'tickFinal', 'correct', 'wrong'] as const).map((effect) => load(effect)));
  } catch {
    // Sounds will load on first use instead.
  }
}

export async function playSoundEffect(effect: SoundEffect) {
  try {
    await init();
    if (!soundEnabled || suspended) return;
    await prepareAudio();
    const sound = await load(effect);
    await sound.setVolumeAsync(effectVolume(effect, soundVolume));
    await sound.replayAsync();
  } catch {
    // Audio should never interrupt game flow.
  }
}
