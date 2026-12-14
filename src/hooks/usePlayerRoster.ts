import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanPlayerNames } from '../games/players';

const ROSTER_KEY = '@groupgames:players';

/**
 * The group's player list, saved on the phone and shared by every game,
 * so names are typed once per night instead of once per game.
 */
export function usePlayerRoster() {
  const [players, setPlayersState] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ROSTER_KEY)
      .then((stored) => {
        if (!active || !stored) return;
        try {
          setPlayersState(cleanPlayerNames(JSON.parse(stored)));
        } catch {
          // Ignore a corrupted saved list.
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPlayers = useCallback((next: string[] | ((current: string[]) => string[])) => {
    setPlayersState((current) => {
      const value = cleanPlayerNames(typeof next === 'function' ? next(current) : next);
      void AsyncStorage.setItem(ROSTER_KEY, JSON.stringify(value)).catch(() => undefined);
      return value;
    });
  }, []);

  return { players, setPlayers, loaded };
}
