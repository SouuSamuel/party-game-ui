import { useCallback, useMemo, useState } from 'react';
import { PAIRS_MIN_PLAYERS, pairUp, randomPairs, type PlayMode } from '../games/engine/teams';

/** Solo/Duplas choice for a game's configuration screen. Pairs start in roster order and can be re-drawn. */
export function usePairs(players: readonly string[], initialMode: PlayMode = 'solo') {
  const canPair = players.length >= PAIRS_MIN_PLAYERS;
  const [mode, setModeState] = useState<PlayMode>(canPair ? initialMode : 'solo');
  const [drawn, setDrawn] = useState<string[][]>();
  const teams = useMemo(() => drawn ?? pairUp(players), [drawn, players]);
  const shuffle = useCallback(() => setDrawn(randomPairs(players)), [players]);
  const setMode = useCallback((next: PlayMode) => setModeState(canPair ? next : 'solo'), [canPair]);
  const active = canPair && mode === 'duplas';
  return { mode: active ? 'duplas' : 'solo', setMode, teams, shuffle, canPair, activeTeams: active ? teams : undefined } as const;
}
