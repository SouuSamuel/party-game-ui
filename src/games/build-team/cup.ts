import { coaches, footballPlayers, formationSlots, type FootballPlayer } from './content';
import { leagueRounds, rngFor, simulateMatch, tableOf, weightedPick, type MatchResult, type TableRow, type TeamBuild, type TeamState } from './state';

/**
 * Solo cup of "Monte seu Time": 16 teams (the player's and 15 from the app), 4 groups of 4, the best
 * two go through, then quarter-finals, semi-finals and final. The whole cup is decided from the seed
 * when it starts; the screen shows it one stage at a time.
 */
export type Cup = {
  /** 1 for the first cup with this team, 2 for the next... Changes the rivals and the results. */
  number: number;
  /** Stage on screen: 0 to 2 are the group rounds, 3 quarter-finals, 4 semi-finals, 5 final. */
  step: number;
  teams: Record<string, TeamBuild>;
  /** The player's team is always the first of group A. */
  groups: string[][];
  /** Every match of the cup; `round` is the stage. */
  matches: MatchResult[];
  champion: string;
};

export const CUP_STAGES = ['1ª rodada da fase de grupos', '2ª rodada da fase de grupos', '3ª rodada da fase de grupos', 'Quartas de final', 'Semifinal', 'Final'] as const;
export const CUP_GROUP_ROUNDS = 3;
export const CUP_GROUP_NAMES = ['A', 'B', 'C', 'D'] as const;

/** Made-up clubs, so no real team is used. */
export const cupTeamNames: readonly string[] = [
  'Real Boteco', 'Trovão FC', 'Unidos da Resenha', 'Atlético Churrasco', 'Furacão da Vila', 'Estrela do Asfalto', 'Galáticos do Bairro', 'Sporting Perrengue',
  'Dínamo da Laje', 'Canela de Ferro', 'Raio Azul', 'Inter de Quintal', 'Leões da Serra', 'Porto Seguro United', 'Tubarões do Litoral', 'Amigos do Zé',
  'Operário do Morro', 'Academia do Drible', 'Fúria Tropical', 'Vento Sul EC', 'Bola Murcha FC', 'Império da Várzea', 'Pantera Negra EC', 'Última Hora FC'
];

/** Average overall the app aims for in each group: an easy, a medium and a hard rival. */
const RIVAL_TARGETS = [76, 80, 84] as const;

function rivalBuild(target: number, blocked: ReadonlySet<string>, random: () => number): TeamBuild {
  const coach = weightedPick(coaches, () => 1, random) ?? coaches[0];
  const used = new Set(blocked);
  const lineup = formationSlots(coach.formation).map((slot): FootballPlayer | null => {
    const pool = footballPlayers.filter((player) => player.position === slot && !used.has(player.id));
    const player = weightedPick(pool, (item) => Math.exp(-(((item.overall - target) / 3) ** 2)) + 1e-6, random) ?? null;
    if (player) used.add(player.id);
    return player;
  });
  return { coach, formation: coach.formation, lineup };
}

export function createCup(state: TeamState, number: number): Cup {
  const team = state.players[0];
  const random = rngFor(state, 900000 + number * 1000);
  const own = state.teams[team];
  const ownIds = new Set(own.lineup.flatMap((player) => (player ? [player.id] : [])));

  const names = cupTeamNames.filter((name) => name !== team);
  const rivals: string[] = [];
  while (rivals.length < 15) rivals.push(names.splice(Math.floor(random() * names.length), 1)[0]);

  const teams: Record<string, TeamBuild> = { [team]: own };
  const groups = CUP_GROUP_NAMES.map((_, group) => {
    // Group A has the player plus one rival of each level; the others repeat the medium level.
    const targets = group === 0 ? [...RIVAL_TARGETS] : [RIVAL_TARGETS[0], RIVAL_TARGETS[1], RIVAL_TARGETS[1], RIVAL_TARGETS[2]];
    const members = targets.map((target) => {
      const name = rivals.pop() as string;
      teams[name] = rivalBuild(target, ownIds, random);
      return name;
    });
    return group === 0 ? [team, ...members] : members;
  });

  const matches: MatchResult[] = [];
  const play = (home: string, away: string, stage: number, id: string) => {
    const result = simulateMatch(home, away, teams[home], teams[away], random, stage >= CUP_GROUP_ROUNDS, id, stage);
    matches.push(result);
    return result.winner as string;
  };
  groups.forEach((members, group) =>
    leagueRounds(members).forEach((games, round) => games.forEach(([home, away], index) => play(home, away, round, `g${group}:${round}:${index}`)))
  );
  const [a, b, c, d] = groups.map((members) => tableOf(members, teams, matches).map((row) => row.team));
  const quarters = [[a[0], b[1]], [c[0], d[1]], [b[0], a[1]], [d[0], c[1]]].map(([home, away], index) => play(home, away, 3, `q${index}`));
  const semis = [play(quarters[0], quarters[1], 4, 's0'), play(quarters[2], quarters[3], 4, 's1')];
  const champion = play(semis[0], semis[1], 5, 'f0');
  return { number, step: 0, teams, groups, matches, champion };
}

export function stageMatches(cup: Cup, stage = cup.step) {
  return cup.matches.filter((match) => match.round === stage);
}

/** The team's match in a stage, if it got that far. */
export function cupMatchOf(cup: Cup, team: string, stage = cup.step) {
  return stageMatches(cup, stage).find((match) => match.home === team || match.away === team);
}

/** Table of one group after `upToStage` (-1 = before the first round). */
export function groupTable(cup: Cup, group: number, upToStage = CUP_GROUP_ROUNDS - 1): TableRow[] {
  const members = cup.groups[group];
  return tableOf(members, cup.teams, cup.matches.filter((match) => match.round < CUP_GROUP_ROUNDS && members.includes(match.home)), upToStage);
}

/** Last stage the team plays. 2 = out in the groups, 5 = reached the final. */
export function lastStageOf(cup: Cup, team: string) {
  return cup.matches.reduce((last, match) => (match.home === team || match.away === team ? Math.max(last, match.round) : last), 0);
}

/** How far the team went, for the final screen. */
export function cupVerdict(cup: Cup, team: string) {
  if (cup.champion === team) return 'Campeão da Copa!';
  return ['', '', 'Eliminado na fase de grupos', 'Eliminado nas quartas de final', 'Eliminado na semifinal', 'Vice-campeão da Copa'][lastStageOf(cup, team)];
}
