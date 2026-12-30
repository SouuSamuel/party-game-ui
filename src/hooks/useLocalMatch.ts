import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlayedGame } from './useDiscovery';
import type { GameId } from '../games/types';
import type { GameModule } from '../games/engine/types';
import { useOnlineMatch, type OnlineMatchValue } from '../online/match/OnlineMatchContext';
import { dispatchMutation, parseJson, playAgainMutation, resetMutation, startMutation } from '../online/match/sync';

/**
 * Match transport for a game module. On one phone it keeps the state here and applies actions
 * with the module's pure rules. Inside an online room (OnlineMatchProvider) the same API reads
 * the shared match and sends each action to the room, so game screens work unchanged online.
 * `start` and `playAgain` reuse the module's content tracking so a new match avoids prompts
 * already played. `start` can take other participants than the roster, e.g. pair names.
 */
export function useLocalMatch<TState, TAction, TConfig>(module: GameModule<TState, TAction, TConfig>, players: readonly string[], gameId: GameId) {
  const online = useOnlineMatch();
  const local = useOnePhoneMatch(module, players);
  const synced = useSyncedMatch(online, module, players);
  usePlayedGame(gameId, (online ? synced : local).state !== undefined);
  return online ? synced : local;
}

function useOnePhoneMatch<TState, TAction, TConfig>(module: GameModule<TState, TAction, TConfig>, players: readonly string[]) {
  const [state, setState] = useState<TState>();
  const [config, setConfig] = useState<TConfig>();
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [participants, setParticipants] = useState<readonly string[]>(players);

  const start = useCallback(
    (nextConfig: TConfig, units: readonly string[] = players) => {
      setConfig(nextConfig);
      setParticipants(units);
      setState(module.createInitialState(nextConfig, units, { excludeContentIds: usedIds }));
    },
    [module, players, usedIds]
  );

  const dispatch = useCallback(
    (action: TAction) => {
      setState((current) => (current === undefined ? current : module.applyAction(current, action)));
    },
    [module]
  );

  const playAgain = useCallback(() => {
    if (config === undefined || state === undefined) return;
    const used = [...usedIds, ...(module.usedContentIds?.(state) ?? [])];
    setUsedIds(used);
    setState(module.createInitialState(config, participants, { excludeContentIds: used }));
  }, [config, module, participants, state, usedIds]);

  /** Back to the configuration step, keeping the content history. */
  const reset = useCallback(() => {
    if (state !== undefined) setUsedIds((current) => [...current, ...(module.usedContentIds?.(state) ?? [])]);
    setState(undefined);
  }, [module, state]);

  return { state, config, start, dispatch, playAgain, reset, finished: state !== undefined && module.isFinished(state) };
}

function useSyncedMatch<TState, TAction, TConfig>(online: OnlineMatchValue | null, module: GameModule<TState, TAction, TConfig>, players: readonly string[]) {
  const stateJson = online?.match.stateJson ?? null;
  const configJson = online?.match.configJson ?? null;
  const state = useMemo(() => parseJson<TState>(stateJson), [stateJson]);
  const config = useMemo(() => parseJson<TConfig>(configJson), [configJson]);
  const registerTurn = online?.registerTurn;

  useEffect(() => {
    if (!registerTurn) return undefined;
    registerTurn(module.turn as never);
    return () => registerTurn(undefined);
  }, [module, registerTurn]);

  const start = useCallback(
    (nextConfig: TConfig, units: readonly string[] = players) => {
      if (!online?.isHost) return;
      if (online.match.secure) { void online.sendSecure({ type: 'start', config: nextConfig }); return; }
      online.mutate(startMutation(module, nextConfig, units));
    },
    [module, online, players]
  );

  const dispatch = useCallback(
    (action: TAction) => {
      if (!online) return;
      if (!online.canAct) return online.notifyBlocked();
      if (online.match.secure) { void online.sendSecure({ type: 'action', action: action as { type: string; id?: string } }); return; }
      online.mutate(dispatchMutation(module, action), module.isParallel?.(action));
    },
    [module, online]
  );

  const playAgain = useCallback(() => online?.match.secure ? void online.sendSecure({ type: 'replay' }) : online?.mutate(playAgainMutation(module)), [module, online]);
  const reset = useCallback(() => online?.match.secure ? void online.sendSecure({ type: 'reset' }) : online?.mutate(resetMutation(module)), [module, online]);

  return { state, config, start, dispatch, playAgain, reset, finished: state !== undefined && module.isFinished(state) };
}
