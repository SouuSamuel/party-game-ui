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

/** Splits the roster for the overlapping avatar stack: the first `max` names and how many are left. */
export function avatarStack(players: string[], max = 5) {
  const shown = players.slice(0, max);
  return { shown, extra: Math.max(0, players.length - shown.length) };
}

/** Short text for the roster summary, e.g. "Ana, Bia e mais 3". */
export function rosterSummary(players: string[], named = 2) {
  if (players.length === 0) return 'Ninguém ainda';
  if (players.length === 1) return players[0];
  if (players.length <= named + 1) return `${players.slice(0, -1).join(', ')} e ${players[players.length - 1]}`;
  return `${players.slice(0, named).join(', ')} e mais ${players.length - named}`;
}

/** Stable color slot for a name, so each person keeps the same avatar color. */
export function playerColorIndex(name: string, slots: number) {
  let sum = 0;
  for (const char of name.trim().toLowerCase()) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return slots > 0 ? sum % slots : 0;
}
