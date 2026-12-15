import { useCallback, useMemo, useState } from 'react';
import { groupSize, groupUp, PAIRS_MIN_PLAYERS, randomPairs, TRIOS_MIN_PLAYERS, type PlayMode } from '../games/engine/teams';

/**
 * Solo / Duplas (/ Trios) choice for a game's configuration screen.
 * Groups start in roster order and can be re-drawn.
 */
export function usePairs(players: readonly string[], initialMode: PlayMode = 'solo', options: { trios?: boolean } = {}) {
  const canPair = players.length >= PAIRS_MIN_PLAYERS;
  const canTrio = Boolean(options.trios) && players.length >= TRIOS_MIN_PLAYERS;
  const allowed = (next: PlayMode): PlayMode => (next === 'trios' ? (canTrio ? 'trios' : canPair ? 'duplas' : 'solo') : next === 'duplas' && !canPair ? 'solo' : next);
  const [mode, setModeState] = useState<PlayMode>(allowed(initialMode));
  const [drawn, setDrawn] = useState<{ mode: PlayMode; teams: string[][] }>();
  const active = allowed(mode);
  const teams = useMemo(() => (drawn && drawn.mode === active ? drawn.teams : groupUp(players, Math.max(2, groupSize(active)))), [active, drawn, players]);
  const shuffle = useCallback(() => setDrawn({ mode: active, teams: randomPairs(players, Math.random, Math.max(2, groupSize(active))) }), [active, players]);
  const setMode = useCallback((next: PlayMode) => setModeState(next), []);
  return { mode: active, setMode, teams, shuffle, canPair, canTrio, activeTeams: active === 'solo' ? undefined : teams } as const;
}
