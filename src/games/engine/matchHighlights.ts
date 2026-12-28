import type { ScoreLedger } from './scoreboard';
export type Achievement = { playerId: string; value: number };
export function bestHighlight(label: string, values: readonly Achievement[], unit: string, lowest = false) {
  if (!values.length) return [];
  const best = (lowest ? Math.min : Math.max)(...values.map(row => row.value));
  const names = [...new Set(values.filter(row => row.value === best).map(row => row.playerId))];
  return [{ label, value: `${names.join(' · ')} — ${best} ${best === 1 ? ({itens:"item", pontos:"ponto", palavras:"palavra", perguntas:"pergunta", acertos:"acerto"} as Record<string,string>)[unit] ?? unit : unit}` }];
}
export function countAchievements(ledger: ScoreLedger, predicate: (points: number) => boolean) {
  const counts = new Map<string, number>();
  for (const entry of ledger) if (predicate(entry.points)) counts.set(entry.playerId, (counts.get(entry.playerId) ?? 0) + 1);
  return [...counts].map(([playerId, value]) => ({ playerId, value }));
}
export function streakAchievements(ledger: ScoreLedger, players: readonly string[], turns: number, prefix: string) {
  return players.flatMap((playerId, player) => {
    let streak = 0, best = 0;
    for (let turn = player; turn < turns; turn += players.length) {
      if (ledger.some(entry => entry.key === prefix + turn && entry.playerId === playerId && entry.points > 0)) best = Math.max(best, ++streak);
      else streak = 0;
    }
    return best ? [{ playerId, value: best }] : [];
  });
}
