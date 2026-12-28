import type { RankingRow } from '../engine/scoreboard';
import type { GameModule } from '../engine/types';
import { createCup, lastStageOf, type Cup } from './cup';
import {
  COACH_FORMATION_BONUS,
  coaches,
  footballPlayers,
  formationSlots,
  LEGEND_WEIGHT,
  positionSector,
  type Coach,
  type FootballPlayer,
  type FormationId,
  type Position,
  type Sector
} from './content';

/**
 * "Monte seu Time" rules, as pure functions.
 * 1. Each team spins a coach and picks a formation (the coach's favourite gives +2 on the overall).
 * 2. Turn by turn, the roulette draws a player and the team puts him in one of its 11 slots.
 *    Out of position he loses rating. Each team can skip a few draws.
 * 3. Solo: shows the team's overall and the team can play a cup against the app (see cup.ts). With 2 or more teams they play a
 *    simulated match (2 teams, penalties on a draw) or an all-against-all league (3 or more).
 * Every random choice comes from the seed stored in the state, so all phones see the same result online.
 */
const selections: Record<string, string[]> = {
  "Brasil": ["alisson","ederson","bento","hugo-souza","weverton","john-victor","gabriel-magalhaes","marquinhos","militao","bremer","beraldo","fabricio-bruno","leo-ortiz","murillo","wesley","vanderson","dodo","arana","alex-sandro","bruno-guimaraes","casemiro","joao-gomes","andre","fabinho","gerson","joelinton","andrey-santos","neymar","paqueta","veiga","raphinha","rodrygo","estevao","luiz-henrique","savinho","antony","vinicius","martinelli","bruno-henrique","joao-pedro","matheus-cunha","gabriel-jesus","richarlison","igor-jesus","pedro","kaio-jorge","vitor-roque","yuri-alberto","endrick","hulk","marcos","thiago-silva","lucio","cafu","carlos-alberto","daniel-alves","roberto-carlos","nilton-santos","marcelo","dunga","falcao","zico","ronaldinho","kaka","socrates","garrincha","rivaldo","pele","ronaldo","romario"],
  "França": ["maignan","kounde","saliba","konate","upamecano","theo-hernandez","mendy","tchouameni","camavinga","kante","platini","zidane","mbappe","henry","dembele","olise","doue","thuram","ekitike","ribery"],
  "Espanha": ["casillas","raya","unai-simon","sergio-ramos","porro","balde","cucurella","grimaldo","huijsen","cubarsi","pedri","rodri","gavi","zubimendi","xavi","iniesta","busquets","nico-williams","yamal"],
  "Anos 2000": ["buffon","casillas","marcos","maldini","cannavaro","cafu","roberto-carlos","lucio","daniel-alves","sergio-ramos","makelele","xavi","iniesta","pirlo","gerrard","zidane","ronaldinho","kaka","figo","robben","cristiano-ronaldo","rivaldo","ribery","ronaldo","henry","messi"],
  "Anos 2010": ["buffon","casillas","neuer","courtois","alisson","ederson","sergio-ramos","thiago-silva","marcelo","daniel-alves","van-dijk","busquets","modric","kroos","xavi","iniesta","pirlo","kante","casemiro","de-bruyne","neymar","robben","messi","cristiano-ronaldo","salah","kane","lewandowski","mbappe","son"],
  "Anos 2020": ["alisson","ederson","courtois","maignan","donnarumma","raya","van-dijk","saliba","ruben-dias","gabriel-magalhaes","marquinhos","rudiger","bastoni","gvardiol","hakimi","alexander-arnold","nuno-mendes","davies","rodri","rice","pedri","vitinha","valverde","bellingham","musiala","wirtz","bruno-fernandes","yamal","saka","raphinha","vinicius","haaland","mbappe","kane","lewandowski","salah"]
};
export const teamPools = ['Todos', 'Lendas', ...Object.keys(selections)];
export const teamModes = ['Clássico', 'Mesmo sorteio', 'Orçamento', 'Trocas', 'Voto coletivo'];
export function roster(pool?: string) {
  if (pool === 'Lendas') return footballPlayers.filter(p => p.legend);
  const ids = pool && Object.prototype.hasOwnProperty.call(selections, pool) ? selections[pool] : undefined;
  return ids ? footballPlayers.filter(p => ids.includes(p.id.split(':')[1])) : footballPlayers;
}

export function cost(player: FootballPlayer) {
  return player.overall >= 92 ? 3 : player.overall >= 87 ? 2 : 1;
}
export const BUDGET = 21;
export function balance(build: TeamBuild) {
  return BUDGET - build.lineup.reduce((sum, p) => sum + (p ? cost(p) : 0), 0);
}

export type TeamConfig = {
  pool?: string;
  variant?: string;
  voters?: string[];
  /** Draws each team can skip in the whole match (0 to 3). */
  rerolls: number;
  /** Mystery mode: overalls stay hidden while the teams are built and show up at the end. */
  hideOveralls?: boolean;
};

export type TeamPhase = 'coach' | 'formation' | 'spin' | 'place' | 'lineups' | 'match' | 'cup' | 'cup-match' | 'final';

export type TeamBuild = {
  coach?: Coach;
  formation?: FormationId;
  /** Player in each slot of the formation (same order as formationSlots). */
  lineup: (FootballPlayer | null)[];
};

export type MatchEvent = {
  minute: number;
  team: string;
  kind: 'goal' | 'save' | 'miss';
  player: string;
  keeper?: string;
};

export type MatchResult = {
  id: string;
  round: number;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  /** Only when a 2-team final ends level. true = scored. */
  penalties?: { home: boolean[]; away: boolean[] };
  winner?: string;
};

export type TeamState = {
  ballots?: number[];
  offer?: { from: string; to: string; give: number; take: number };
  tradeDone?: boolean;
  config: TeamConfig;
  players: string[];
  seed: number;
  draws: number;
  /** Setup turn: teams spin a coach and pick a formation one after another. */
  setupIndex: number;
  /** Build turn counter: team = players[turn % players.length]. */
  turn: number;
  phase: TeamPhase;
  current?: FootballPlayer;
  usedIds: string[];
  usedCoachIds: string[];
  teams: Record<string, TeamBuild>;
  rerollsLeft: Record<string, number>;
  matches: MatchResult[];
  /** League round on screen (phase 'match'). */
  round: number;
  rounds: number;
  /** Solo cup against the app, once it starts. */
  cup?: Cup;
};

export type TeamAction =
  | { type: "OFFER"; from: string; to: string; give: number; take: number }
  | { type: "RESPOND"; accept: boolean }
  | { type: 'SPIN_COACH' }
  | { type: 'FORMATION'; formation: FormationId }
  | { type: 'SPIN' }
  | { type: 'PLACE'; slot: number }
  | { type: 'REROLL' }
  | { type: 'NEXT' }
  /** Solo: starts a cup with the finished team (again after a cup ends). */
  | { type: 'START_CUP' };

export const TEAM_MIN_PLAYERS = 1;
export const TEAM_MAX_PLAYERS = 12;
export const TEAM_REROLL_OPTIONS = [0, 1, 2, 3] as const;
export const TEAM_SLOT_COUNT = 11;
/** Rating a goalkeeper gets on the field, or a field player in goal. */
export const WRONG_GOALKEEPER_RATING = 30;

// ---------- random numbers from the seed ----------

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFor(state: Pick<TeamState, 'seed'>, salt: number) {
  return mulberry32((state.seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
}

export function weightedPick<T>(items: readonly T[], weight: (item: T) => number, random: () => number): T | undefined {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  if (items.length === 0 || total <= 0) return items[0];
  let roll = random() * total;
  for (const item of items) {
    roll -= weight(item);
    if (roll < 0) return item;
  }
  return items[items.length - 1];
}

// ---------- positions and ratings ----------

const neighbours: Record<Position, Position[]> = {
  GOL: [],
  ZAG: ['LD', 'LE', 'VOL'],
  LD: ['LE', 'ZAG', 'PD'],
  LE: ['LD', 'ZAG', 'PE'],
  VOL: ['MC', 'ZAG'],
  MC: ['VOL', 'MEI'],
  MEI: ['MC', 'ATA', 'PD', 'PE'],
  PD: ['PE', 'ATA', 'MEI'],
  PE: ['PD', 'ATA', 'MEI'],
  ATA: ['PD', 'PE', 'MEI']
};

const sectorOrder: Sector[] = ['gol', 'defesa', 'meio', 'ataque'];

/** How much a player loses in a slot: 0 in his position, more the further away it is. */
export function positionPenalty(player: Position, slot: Position) {
  if (player === slot) return 0;
  if (player === 'GOL' || slot === 'GOL') return Infinity;
  if (neighbours[player].includes(slot)) return 4;
  const distance = Math.abs(sectorOrder.indexOf(positionSector[player]) - sectorOrder.indexOf(positionSector[slot]));
  if (distance === 0) return 7;
  if (distance === 1) return 12;
  return 20;
}

export function slotRating(player: FootballPlayer, slot: Position) {
  const penalty = positionPenalty(player.position, slot);
  if (penalty === Infinity) return WRONG_GOALKEEPER_RATING;
  return Math.max(WRONG_GOALKEEPER_RATING, player.overall - penalty);
}

export type TeamRatings = { overall: number; ataque: number; meio: number; defesa: number; bonus: number; best?: FootballPlayer; filled: number };

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

/** Team overall (average of the 11 with position losses, plus the coach bonus) and sector ratings. */
export function teamRatings(build: TeamBuild | undefined): TeamRatings {
  if (!build?.formation) return { overall: 0, ataque: 0, meio: 0, defesa: 0, bonus: 0, filled: 0 };
  const slots = formationSlots(build.formation);
  const bonus = build.coach && build.coach.formation === build.formation ? COACH_FORMATION_BONUS : 0;
  const rated = slots.flatMap((slot, index) => {
    const player = build.lineup[index];
    return player ? [{ slot, player, rating: slotRating(player, slot) }] : [];
  });
  const of = (sector: Sector) => rated.filter((row) => positionSector[row.slot] === sector).map((row) => row.rating);
  const keeper = of('gol');
  const defenders = of('defesa');
  const defesa = defenders.length || keeper.length ? average(defenders) * (keeper.length ? 0.7 : 1) + (keeper.length ? average(keeper) * (defenders.length ? 0.3 : 1) : 0) : 0;
  const ataque = average([...of('ataque'), ...rated.filter((row) => row.slot === 'MEI').map((row) => row.rating)]);
  const best = [...rated].sort((a, b) => b.rating - a.rating)[0]?.player;
  const round = (value: number) => (value > 0 ? Math.min(99, Math.round(value + bonus)) : 0);
  return {
    overall: round(average(rated.map((row) => row.rating))),
    ataque: round(ataque),
    meio: round(average(of('meio'))),
    defesa: round(defesa),
    bonus,
    best,
    filled: rated.length
  };
}

// ---------- turns ----------

export function setupTeam(state: TeamState) {
  return state.players[state.setupIndex];
}

export function currentTeam(state: TeamState) {
  if (state.phase === 'coach' || state.phase === 'formation') return setupTeam(state);
  return state.players[state.turn % Math.max(1, state.players.length)];
}

export function currentRound(state: TeamState) {
  return Math.floor(state.turn / Math.max(1, state.players.length));
}

export function emptySlots(build: TeamBuild | undefined): number[] {
  if (!build?.formation) return [];
  return formationSlots(build.formation)
    .map((_, index) => index)
    .filter((index) => !build.lineup[index]);
}

/** Draws a player who still fits an empty sector of the team (so nobody ends up without a goalkeeper). */
function drawPlayer(state: TeamState, team: string): TeamState {
  const build = state.teams[team];
  const slots = build?.formation ? formationSlots(build.formation) : [];
  const openSectors = new Set(emptySlots(build).map((index) => positionSector[slots[index]]));
  const used = new Set(state.usedIds);
  const same = state.config.variant === 'Mesmo sorteio';
  const own = new Set(build.lineup.map(p => p?.id));
  const cap = balance(build) - (emptySlots(build).length - 1);
  const options = roster(state.config.variant === "Orçamento" ? undefined : state.config.pool).filter(p => !own.has(p.id) && (state.config.variant !== 'Orçamento' || cost(p) <= cap));
  const available = options.filter(p => openSectors.has(positionSector[p.position]));
  const candidates = available.length ? available : options;
  const fresh = candidates.filter(p => !used.has(p.id));
  const pool = same ? options : fresh.length ? fresh : candidates;
  const salt = same ? currentRound(state) : state.draws;
  const player = weightedPick(pool, item => item.legend && (!state.config.pool || state.config.pool === 'Todos') ? LEGEND_WEIGHT : 1, rngFor(state, 1000 + salt));
  if (!player) return state;
  return { ...state, current: player, draws: state.draws + 1, usedIds: [...state.usedIds, player.id] };
}

// ---------- matches ----------

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function scorerPool(build: TeamBuild) {
  if (!build.formation) return [];
  const slots = formationSlots(build.formation);
  return slots.flatMap((slot, index) => {
    const player = build.lineup[index];
    if (!player || slot === 'GOL') return [];
    const weight = slot === 'ATA' ? 6 : positionSector[slot] === 'ataque' ? 4 : slot === 'MEI' ? 3 : positionSector[slot] === 'meio' ? 1.5 : 0.5;
    return [{ player, weight }];
  });
}

function keeperOf(build: TeamBuild) {
  if (!build.formation) return undefined;
  const index = formationSlots(build.formation).indexOf('GOL');
  return build.lineup[index] ?? undefined;
}

/** Plays one match. Midfield decides how many chances, attack against defence decides how many go in. */
export function simulateMatch(home: string, away: string, homeBuild: TeamBuild, awayBuild: TeamBuild, random: () => number, knockout: boolean, id = `${home}x${away}`, round = 0): MatchResult {
  const a = teamRatings(homeBuild);
  const b = teamRatings(awayBuild);
  const events: MatchEvent[] = [];
  const goals = { [home]: 0, [away]: 0 };
  const sides = [
    { team: home, own: a, rival: b, build: homeBuild, rivalBuild: awayBuild },
    { team: away, own: b, rival: a, build: awayBuild, rivalBuild: homeBuild }
  ];
  for (const side of sides) {
    const chances = clamp(Math.round(5 + (side.own.meio - side.rival.meio) / 4 + (side.own.overall - side.rival.overall) / 8 + (random() * 3 - 1.5)), 2, 9);
    const chance = clamp(0.22 + (side.own.ataque - side.rival.defesa) / 45, 0.06, 0.55);
    const shooters = scorerPool(side.build);
    const keeper = keeperOf(side.rivalBuild)?.name;
    for (let index = 0; index < chances; index += 1) {
      const minute = 1 + Math.floor(random() * 90);
      const shooter = weightedPick(shooters, (row) => row.weight, random)?.player.name ?? side.team;
      const roll = random();
      if (roll < chance) {
        goals[side.team] += 1;
        events.push({ minute, team: side.team, kind: 'goal', player: shooter });
      } else if (roll < chance + (1 - chance) * 0.5) {
        events.push({ minute, team: side.team, kind: 'save', player: shooter, keeper });
      } else {
        events.push({ minute, team: side.team, kind: 'miss', player: shooter });
      }
    }
  }
  events.sort((x, y) => x.minute - y.minute || (x.team === home ? -1 : 1));
  const result: MatchResult = { id, round, home, away, homeGoals: goals[home], awayGoals: goals[away], events };
  if (result.homeGoals !== result.awayGoals) {
    result.winner = result.homeGoals > result.awayGoals ? home : away;
    return result;
  }
  if (!knockout) return result;
  const kick = (own: TeamRatings, rival: TeamRatings) => random() < clamp(0.75 + (own.ataque - rival.defesa) / 200, 0.6, 0.9);
  const penalties = { home: [] as boolean[], away: [] as boolean[] };
  const count = (list: boolean[]) => list.filter(Boolean).length;
  for (let index = 0; index < 20; index += 1) {
    penalties.home.push(kick(a, b));
    if (index < 5) {
      const left = 4 - index;
      if (count(penalties.home) > count(penalties.away) + left + 1 || count(penalties.away) > count(penalties.home) + left) break;
    }
    penalties.away.push(kick(b, a));
    const done = index < 5 ? Math.abs(count(penalties.home) - count(penalties.away)) > 4 - index : count(penalties.home) !== count(penalties.away);
    if (done) break;
  }
  result.penalties = penalties;
  result.winner = count(penalties.home) > count(penalties.away) ? home : away;
  return result;
}

/** All-against-all fixtures (circle method), grouped in rounds. */
export function leagueRounds(teams: readonly string[]): [string, string][][] {
  const list: (string | null)[] = [...teams];
  if (list.length % 2 === 1) list.push(null);
  const rounds: [string, string][][] = [];
  for (let round = 0; round < list.length - 1; round += 1) {
    const games: [string, string][] = [];
    for (let index = 0; index < list.length / 2; index += 1) {
      const home = list[index];
      const away = list[list.length - 1 - index];
      if (home && away) games.push(round % 2 === 0 ? [home, away] : [away, home]);
    }
    rounds.push(games);
    list.splice(1, 0, list.pop() as string | null);
  }
  return rounds;
}

function playAllMatches(state: TeamState): TeamState {
  if (state.players.length < 2) return { ...state, matches: [], rounds: 0 };
  const rounds = leagueRounds(state.players);
  const knockout = state.players.length === 2;
  const matches = rounds.flatMap((games, round) =>
    games.map(([home, away], index) =>
      simulateMatch(home, away, state.teams[home], state.teams[away], rngFor(state, 50000 + round * 100 + index), knockout, `r${round}:${index}`, round)
    )
  );
  return { ...state, matches, rounds: rounds.length };
}

export type TableRow = { team: string; played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number; overall: number };

/** Table of `teams` after the given round (default: all), sorted by points, goal difference and goals. */
export function tableOf(teams: readonly string[], builds: Record<string, TeamBuild>, matches: readonly MatchResult[], upToRound = Infinity): TableRow[] {
  const rows: Record<string, TableRow> = Object.fromEntries(
    teams.map((team) => [team, { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0, overall: teamRatings(builds[team]).overall }])
  );
  for (const match of matches) {
    if (match.round > upToRound) continue;
    const home = rows[match.home];
    const away = rows[match.away];
    if (!home || !away) continue;
    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeGoals;
    home.goalsAgainst += match.awayGoals;
    away.goalsFor += match.awayGoals;
    away.goalsAgainst += match.homeGoals;
    if (match.homeGoals > match.awayGoals) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (match.homeGoals < match.awayGoals) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  }
  return Object.values(rows).sort(
    (a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      b.overall - a.overall ||
      teams.indexOf(a.team) - teams.indexOf(b.team)
  );
}

export function leagueTable(state: TeamState, upToRound = Infinity): TableRow[] {
  return tableOf(state.players, state.teams, state.matches, upToRound);
}

/** Final ranking for the shared final panel. Solo and league: by table; 2 teams: the match winner first. */
export function finalRanking(state: TeamState): RankingRow[] {
  if (state.players.length === 1) return [{ playerId: state.players[0], points: teamRatings(state.teams[state.players[0]]).overall, position: 1 }];
  if (state.players.length === 2 && state.matches[0]?.winner) {
    const winner = state.matches[0].winner;
    const loser = state.players.find((team) => team !== winner) ?? '';
    return [
      { playerId: winner, points: 3, position: 1 },
      { playerId: loser, points: 0, position: 2 }
    ];
  }
  return leagueTable(state).map((row, index) => ({ playerId: row.team, points: row.points, position: index + 1 }));
}

export function roundMatches(state: TeamState, round = state.round) {
  return state.matches.filter((match) => match.round === round);
}

// ---------- module ----------

export const buildTeamModule: GameModule<TeamState, TeamAction, TeamConfig> = {
  createInitialState(config, players, options = {}) {
    const random = options.random ?? Math.random;
    const rerolls = config.variant === "Mesmo sorteio" || config.variant === "Voto coletivo" ? 0 : clamp(Math.round(config.rerolls) || 0, 0, 3);
    return {
      config: { ...config, rerolls, hideOveralls: Boolean(config.hideOveralls) },
      players: [...players],
      seed: Math.floor(random() * 2 ** 31),
      draws: 0,
      setupIndex: 0,
      turn: 0,
      phase: 'coach',
      usedIds: [],
      usedCoachIds: [],
      teams: Object.fromEntries(players.map((player) => [player, { lineup: Array<FootballPlayer | null>(TEAM_SLOT_COUNT).fill(null) }])),
      rerollsLeft: Object.fromEntries(players.map((player) => [player, rerolls])),
      matches: [],
      round: 0,
      rounds: 0
    };
  },

  applyAction(state, action) {
    switch (action.type) {
      case 'SPIN_COACH': {
        const team = setupTeam(state);
        if (state.phase !== 'coach' || !team) return state;
        const used = new Set(state.usedCoachIds);
        const pool = coaches.filter((coach) => !used.has(coach.id));
        const coach = weightedPick(pool.length ? pool : coaches, () => 1, rngFor(state, 7 + state.setupIndex));
        if (!coach) return state;
        return {
          ...state,
          phase: 'formation',
          usedCoachIds: [...state.usedCoachIds, coach.id],
          teams: { ...state.teams, [team]: { ...state.teams[team], coach } }
        };
      }
      case 'FORMATION': {
        const team = setupTeam(state);
        if (state.phase !== 'formation' || !team || formationSlots(action.formation).length !== TEAM_SLOT_COUNT) return state;
        const teams = { ...state.teams, [team]: { ...state.teams[team], formation: action.formation } };
        const setupIndex = state.setupIndex + 1;
        if (setupIndex < state.players.length) return { ...state, teams, setupIndex, phase: 'coach' };
        return { ...state, teams, setupIndex, phase: 'spin' };
      }
      case 'SPIN':
        return state.phase === 'spin' && state.players.length > 0 ? { ...drawPlayer(state, currentTeam(state)), phase: 'place' } : state;
      case 'REROLL': {
        const team = currentTeam(state);
        if (state.phase !== 'place' || (state.rerollsLeft[team] ?? 0) <= 0) return state;
        return drawPlayer({ ...state, rerollsLeft: { ...state.rerollsLeft, [team]: state.rerollsLeft[team] - 1 } }, team);
      }
      case 'PLACE': {
        const team = currentTeam(state);
        const build = state.teams[team];
        if (state.phase !== 'place' || !state.current || !build || !emptySlots(build).includes(action.slot)) return state;
        const voters = state.config.voters;
        const votes = [...(state.ballots ?? []), action.slot];
        if (voters && votes.length < voters.length) return { ...state, ballots: votes };
        const frequency = (slot: number) => votes.filter(v => v === slot).length;
        const winner = votes.reduce((best, slot) => frequency(slot) > frequency(best) ? slot : best);
        const lineup = [...build.lineup];
        lineup[winner] = state.current;
        const turn = state.turn + 1;
        const placed: TeamState = { ...state, ballots: [], teams: { ...state.teams, [team]: { ...build, lineup } }, turn, current: undefined };
        if (turn >= state.players.length * TEAM_SLOT_COUNT) return { ...playAllMatches(placed), phase: 'lineups' };
        return { ...placed, phase: 'spin' };
      }
      case 'OFFER': {
        if (state.config.variant !== 'Trocas' || state.phase !== 'lineups' || state.offer || state.tradeDone) return state;
        const { from, to, give, take } = action;
        if (from !== state.players[0] || from === to || !state.players.includes(from) || !state.players.includes(to) ||
          !Number.isInteger(give) || !Number.isInteger(take) || !state.teams[from].lineup[give] || !state.teams[to].lineup[take]) return state;
        return { ...state, offer: { from, to, give, take } };
      }
      case 'RESPOND': {
        if (state.phase !== 'lineups' || !state.offer) return state;
        if (!action.accept) return { ...state, offer: undefined };
        const { from, to, give, take } = state.offer;
        const a = [...state.teams[from].lineup], b = [...state.teams[to].lineup];
        if (a.some(p => p?.id === b[take]?.id) || b.some(p => p?.id === a[give]?.id)) return { ...state, offer: undefined };
        [a[give], b[take]] = [b[take], a[give]];
        const teams = { ...state.teams, [from]: { ...state.teams[from], lineup: a }, [to]: { ...state.teams[to], lineup: b } };
        return playAllMatches({ ...state, teams, tradeDone: true, offer: undefined });
      }
      case 'NEXT':
        if (state.offer) return state;
        if (state.phase === 'lineups') return state.rounds > 0 ? { ...state, phase: 'match', round: 0 } : { ...state, phase: 'final' };
        if (state.phase === 'match') return state.round + 1 < state.rounds ? { ...state, round: state.round + 1 } : { ...state, phase: 'final' };
        if (state.phase === 'cup') return { ...state, phase: 'cup-match' };
        if (state.phase === 'cup-match' && state.cup) {
          if (state.cup.step >= lastStageOf(state.cup, state.players[0])) return { ...state, phase: 'final' };
          return { ...state, phase: 'cup', cup: { ...state.cup, step: state.cup.step + 1 } };
        }
        return state;
      case 'START_CUP':
        if (state.players.length !== 1 || (state.phase !== 'lineups' && state.phase !== 'final')) return state;
        return { ...state, phase: 'cup', cup: createCup(state, (state.cup?.number ?? 0) + 1) };
      default:
        return state;
    }
  },

  turn(state) {
    if (state.offer) return { actors: [state.offer.to], waitText: 'Aguardando resposta à troca.' };
    if (state.phase === "lineups" && state.config.variant === "Trocas" && !state.tradeDone) return { actors: [state.players[0]], waitText: "O primeiro técnico pode propor uma troca antes da partida." };
    if (state.phase === 'place' && state.config.voters?.length) {
      return { actors: [state.config.voters[state.ballots?.length ?? 0]], hiddenFrom: 'non-actors', waitText: 'Votação da vaga em andamento.' };
    }
    const team = currentTeam(state);
    if (state.phase === 'coach' || state.phase === 'formation') return { actors: [team], waitText: 'Ele está sorteando o técnico e escolhendo a formação.' };
    if (state.phase === 'spin' || state.phase === 'place') return { actors: [team], waitText: 'A roleta é dele agora. Torça para vir um perna de pau!' };
    return undefined;
  },

  isFinished(state) {
    return state.phase === 'final';
  },

  usedContentIds(state) {
    return [...state.usedIds];
  }
};
