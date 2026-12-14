/** Player list helpers shared by every local game. */

/** Reads the `players` route param (a JSON string array) that the setup screen sends to a game. */
export function parsePlayersParam(value?: string | string[]): string[] {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return [];

  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed.filter((player): player is string => typeof player === 'string') : [];
  } catch {
    return [];
  }
}

/** Builds the `players` route param for a game screen. */
export function playersParam(players: string[]) {
  return JSON.stringify(players);
}

/** Trims names, drops empty ones and keeps at most `max` names. */
export function cleanPlayerNames(players: unknown, max = 30): string[] {
  if (!Array.isArray(players)) return [];
  return players
    .filter((player): player is string => typeof player === 'string')
    .map((player) => player.trim())
    .filter(Boolean)
    .slice(0, max);
}

/** Returns true if the name is already in the list (case and spaces ignored). */
export function hasPlayerName(players: string[], name: string) {
  const key = name.trim().toLowerCase();
  return players.some((player) => player.trim().toLowerCase() === key);
}
