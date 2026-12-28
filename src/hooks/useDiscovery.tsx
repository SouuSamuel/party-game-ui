import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decodeDiscovery, DISCOVERY_KEY, EMPTY_DISCOVERY, updateDiscovery, type DiscoveryAction, type DiscoveryData, type PlayerFilter } from '../games/discovery';
import type { GameId } from '../games/types';

type DiscoveryValue = DiscoveryData & {
  filter: PlayerFilter;
  setFilter: (count: PlayerFilter) => void;
  toggleFavorite: (id: GameId) => void;
  recordPlayed: (id: GameId) => void;
  clearDiscovery: () => Promise<void>;
};
const Context = createContext<DiscoveryValue | null>(null);

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(EMPTY_DISCOVERY);
  const [filter, setFilter] = useState<PlayerFilter>(null);
  const current = useRef(data);
  const ready = useRef(false);
  const pending = useRef<DiscoveryAction[]>([]);
  const writes = useRef(Promise.resolve());
  const persist = useCallback((next: DiscoveryData) => {
    writes.current = writes.current.then(() => AsyncStorage.setItem(DISCOVERY_KEY, JSON.stringify(next))).catch(() => undefined);
    return writes.current;
  }, []);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DISCOVERY_KEY).catch(() => null).then(raw => {
      if (!active) return;
      const actions = pending.current.splice(0);
      const next = actions.reduce(updateDiscovery, decodeDiscovery(raw));
      current.current = next;
      ready.current = true;
      setData(next);
      if (actions.length) void persist(next);
    });
    return () => { active = false; };
  }, [persist]);
  const dispatch = useCallback((action: DiscoveryAction) => {
    if (!ready.current) pending.current.push(action);
    const next = updateDiscovery(current.current, action);
    if (next === current.current) return;
    current.current = next;
    setData(next);
    if (ready.current) void persist(next);
  }, [persist]);
  const toggleFavorite = useCallback((id: GameId) => dispatch({ type: 'favorite', id }), [dispatch]);
  const recordPlayed = useCallback((id: GameId) => dispatch({ type: 'played', id }), [dispatch]);
  const clearDiscovery = useCallback(async () => {
    dispatch({ type: 'clear' });
    setFilter(null);
    await writes.current;
  }, [dispatch]);
  return <Context.Provider value={{ ...data, filter, setFilter, toggleFavorite, recordPlayed, clearDiscovery }}>{children}</Context.Provider>;
}

export function useDiscovery() {
  const context = useContext(Context);
  if (!context) throw new Error('DiscoveryProvider missing');
  return context;
}

/** Record the transition into actual play, never the setup screen. */
export function usePlayedGame(id: GameId | undefined, started: boolean) {
  const { recordPlayed } = useDiscovery();
  useEffect(() => { if (id && started) recordPlayed(id); }, [id, started, recordPlayed]);
}
