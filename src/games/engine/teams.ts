import { shuffleWith, type RandomSource } from './types';

/**
 * Pairs ("duplas") shared by every game that has a pairs mode.
 * A team is a list of player names; its display name ("Ana & Bruno") is also its
 * scoreboard id, so the score ledger and ranking work the same as for single players.
 */
export type PlayMode = 'solo' | 'duplas' | 'trios';

export const PAIRS_MIN_PLAYERS = 4;
export const TRIOS_MIN_PLAYERS = 6;

export function groupSize(mode: PlayMode) {
  return mode === 'trios' ? 3 : mode === 'duplas' ? 2 : 1;
}

/**
 * Splits players in groups of `size`, in the given order. A single leftover player joins the
 * last group; two leftovers (trios) become a pair.
 */
export function groupUp(players: readonly string[], size = 2): string[][] {
  const teams: string[][] = [];
  const full = Math.floor(players.length / size) * size;
  for (let index = 0; index < full; index += size) teams.push(players.slice(index, index + size));
  const rest = players.slice(full);
  if (rest.length === 1 && teams.length > 0) teams[teams.length - 1].push(rest[0]);
  else if (rest.length >= 2) teams.push(rest);
  return teams;
}

/** Pairs in the given order. With an odd count the last team has 3. */
export function pairUp(players: readonly string[]): string[][] {
  return groupUp(players, 2);
}

export function randomPairs(players: readonly string[], random: RandomSource = Math.random, size = 2) {
  return groupUp(shuffleWith(players, random), size);
}

export function teamName(members: readonly string[]) {
  if (members.length <= 1) return members[0] ?? '';
  return `${members.slice(0, -1).join(', ')} & ${members[members.length - 1]}`;
}

/** Keeps only valid teams: 2+ members, every member a known player, nobody twice. Needs 2+ teams. */
export function validTeams(teams: readonly (readonly string[])[] | undefined, players: readonly string[]): string[][] | undefined {
  if (!teams) return undefined;
  const known = new Set(players);
  const seen = new Set<string>();
  const result: string[][] = [];
  for (const team of teams) {
    const members = team.filter((member) => known.has(member) && !seen.has(member));
    members.forEach((member) => seen.add(member));
    if (members.length >= 2) result.push(members);
  }
  return result.length >= 2 ? result : undefined;
}

export function findTeam(teams: readonly (readonly string[])[], player: string) {
  return teams.find((team) => team.includes(player));
}

/** Turn order that alternates teams: A1, B1, C1, A2, B2, C2, (A3 for a trio). */
export function interleaveTeams(teams: readonly (readonly string[])[]): string[] {
  const order: string[] = [];
  const longest = Math.max(0, ...teams.map((team) => team.length));
  for (let slot = 0; slot < longest; slot += 1) for (const team of teams) if (team[slot]) order.push(team[slot]);
  return order;
}
