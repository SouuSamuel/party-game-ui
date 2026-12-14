import { useCallback, useState } from 'react';
import type { GameModule } from '../games/engine/types';

/**
 * Local (one phone) transport for a game module: keeps the match state on this phone
 * and applies actions with the module's pure rules. `start` and `playAgain` reuse the
 * module's content tracking so a new match avoids prompts already played.
 * `start` can take other participants than the roster, e.g. pair names in pairs mode.
 */
export function useLocalMatch<TState, TAction, TConfig>(module: GameModule<TState, TAction, TConfig>, players: readonly string[]) {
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
