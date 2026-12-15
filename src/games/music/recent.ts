import type { DeezerSourceKind } from './deezer';

export type RecentPlaylist = { kind: DeezerSourceKind; id: string; title: string; playable: number };

export const MAX_RECENT_PLAYLISTS = 5;

/** Puts a playlist at the top of the recent list, without repeats, keeping the newest 5. */
export function rememberPlaylist(current: readonly RecentPlaylist[], item: RecentPlaylist): RecentPlaylist[] {
  const rest = current.filter((other) => !(other.kind === item.kind && other.id === item.id));
  return [item, ...rest].slice(0, MAX_RECENT_PLAYLISTS);
}
