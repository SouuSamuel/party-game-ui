import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { rememberPlaylist, type RecentPlaylist } from '../games/music/recent';

const KEY = '@groupgames:musicPlaylists';

/** The last playlists the group played in "Adivinhe a Música", saved on this phone. */
export function useRecentPlaylists() {
  const [recent, setRecent] = useState<RecentPlaylist[]>([]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((stored) => {
        if (!active || !stored) return;
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setRecent(parsed.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string'));
        } catch {
          // Ignore a corrupted list.
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback((next: (current: RecentPlaylist[]) => RecentPlaylist[]) => {
    setRecent((current) => {
      const value = next(current);
      void AsyncStorage.setItem(KEY, JSON.stringify(value)).catch(() => undefined);
      return value;
    });
  }, []);

  const remember = useCallback((item: RecentPlaylist) => save((current) => rememberPlaylist(current, item)), [save]);
  const forget = useCallback((item: RecentPlaylist) => save((current) => current.filter((other) => !(other.kind === item.kind && other.id === item.id))), [save]);

  return { recent, remember, forget };
}
