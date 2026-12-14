/**
 * Score ledger shared by every game.
 * Each entry has a unique key (e.g. "r3:Ana:maioria"), so applying the same
 * scoring twice (double tap, repeated action) never counts twice.
 */
export type ScoreEntry = {
  key: string;
  playerId: string;
  points: number;
};

export type ScoreLedger = readonly ScoreEntry[];

export type RankingRow = {
  playerId: string;
  points: number;
  /** 1-based position; tied players share the same position. */
  position: number;
};

export function addScore(ledger: ScoreLedger, entry: ScoreEntry): ScoreLedger {
  if (ledger.some((current) => current.key === entry.key)) return ledger;
  return [...ledger, entry];
}

export function addScores(ledger: ScoreLedger, entries: readonly ScoreEntry[]): ScoreLedger {
  return entries.reduce<ScoreLedger>((current, entry) => addScore(current, entry), ledger);
}

export function scoreTotals(ledger: ScoreLedger, playerIds: readonly string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const playerId of playerIds) totals[playerId] = 0;
  for (const entry of ledger) totals[entry.playerId] = (totals[entry.playerId] ?? 0) + entry.points;
  return totals;
}

/** Players sorted by points (desc), keeping the original order for ties. */
export function ranking(ledger: ScoreLedger, playerIds: readonly string[]): RankingRow[] {
  const totals = scoreTotals(ledger, playerIds);
  const sorted = playerIds
    .map((playerId, index) => ({ playerId, points: totals[playerId] ?? 0, index }))
    .sort((a, b) => b.points - a.points || a.index - b.index);

  return sorted.map((row, index) => {
    const firstWithSamePoints = sorted.findIndex((other) => other.points === row.points);
    return { playerId: row.playerId, points: row.points, position: (firstWithSamePoints === -1 ? index : firstWithSamePoints) + 1 };
  });
}
