import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';

/**
 * Info about the over-the-air update (EAS Update) the app is running, and a check for newer ones.
 * In development, Expo Go without updates, or the build's own embedded bundle there is no update
 * to report, so `currentUpdate()` returns undefined.
 */
const LAST_SEEN_KEY = '@groupgames:last-update-seen';

export type UpdateInfo = { id: string; createdAt: Date };

export function formatUpdateDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function currentUpdate(): UpdateInfo | undefined {
  try {
    if (!Updates.isEnabled || Updates.isEmbeddedLaunch || !Updates.updateId || !Updates.createdAt) return undefined;
    return { id: Updates.updateId, createdAt: Updates.createdAt };
  } catch {
    return undefined;
  }
}

/** The running update, if the user has not seen the notice for it yet. */
export async function unseenUpdate(): Promise<UpdateInfo | undefined> {
  const update = currentUpdate();
  if (!update) return undefined;
  try {
    const seen = await AsyncStorage.getItem(LAST_SEEN_KEY);
    return seen === update.id ? undefined : update;
  } catch {
    return update;
  }
}

export async function markUpdateSeen(id: string) {
  try {
    await AsyncStorage.setItem(LAST_SEEN_KEY, id);
  } catch {
    // Showing the notice again next time is fine.
  }
}

/** Downloads a newer update if there is one. Returns its date when it is ready to apply. */
export async function downloadNewerUpdate(): Promise<Date | undefined> {
  if (__DEV__ || !Updates.isEnabled) return undefined;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return undefined;
    const result = await Updates.fetchUpdateAsync();
    if (!result.isNew) return undefined;
    const created = (result.manifest as { createdAt?: string } | undefined)?.createdAt;
    return created ? new Date(created) : new Date();
  } catch {
    return undefined;
  }
}

export async function restartWithUpdate() {
  try {
    await Updates.reloadAsync();
  } catch {
    // If the reload fails, the update still applies the next time the app opens.
  }
}
