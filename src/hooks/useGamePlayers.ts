import { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { parsePlayersParam } from '../games/players';
import { useOnlineMatch } from '../online/match/OnlineMatchContext';

/** Players of the game screen: the room's players online, otherwise the `players` route param. */
export function useGamePlayers(): string[] {
  const params = useLocalSearchParams();
  const online = useOnlineMatch();
  const onlinePlayers = online?.players;
  return useMemo(() => onlinePlayers ?? parsePlayersParam(params.players), [onlinePlayers, params.players]);
}
