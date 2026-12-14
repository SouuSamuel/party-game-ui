import { useCallback, useState } from 'react';
import type { GameModule } from '../games/engine/types';

/**
 * Local (one phone) transport for a game module: keeps the match state on this phone
 * and applies actions with the module's pure rules. `start` and `playAgain` reuse the
 * module's content tracking so a new match avoids prompts already played.
 */
export function useLocalMatch<TState, TAction, TConfig>(module: GameModule<TState, TAction, TConfig>, players: readonly string[]) {
  const [state, setState] = useState<TState>();
  const [config, setConfig] = useState<TConfig>();
  const [usedIds, setUsedIds] = useState<string[]>([]);

  const start = useCallback(
    (nextConfig: TConfig) => {
      setConfig(nextConfig);
      setState(module.createInitialState(nextConfig, players, { excludeContentIds: usedIds }));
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
    setState(module.createInitialState(config, players, { excludeContentIds: used }));
  }, [config, module, players, state, usedIds]);

  /** Back to the configuration step, keeping the content history. */
  const reset = useCallback(() => {
    if (state !== undefined) setUsedIds((current) => [...current, ...(module.usedContentIds?.(state) ?? [])]);
    setState(undefined);
  }, [module, state]);

  return { state, config, start, dispatch, playAgain, reset, finished: state !== undefined && module.isFinished(state) };
}
