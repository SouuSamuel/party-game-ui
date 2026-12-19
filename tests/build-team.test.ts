import test from 'node:test';
import { coaches, footballPlayers, formations, formationSlots, positionSector } from '../src/games/build-team/content';
import { cupMatchOf, cupTeamNames, cupVerdict, CUP_STAGES, groupTable, lastStageOf, stageMatches } from '../src/games/build-team/cup';
import { footballImages } from '../src/games/build-team/images';
import {
  buildTeamModule,
  currentTeam,
  emptySlots,
  finalRanking,
  leagueRounds,
  leagueTable,
  slotRating,
  teamRatings,
  TEAM_SLOT_COUNT,
  WRONG_GOALKEEPER_RATING,
  type TeamState
} from '../src/games/build-team/state';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

function seeded(seed = 7) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

/** Plays the whole build: favourite formation, and each player in his own position when possible. */
function build(players: string[], seed = 7) {
  let state = buildTeamModule.createInitialState({ rerolls: 1 }, players, { random: seeded(seed) });
  while (state.phase === 'coach' || state.phase === 'formation') {
    state = buildTeamModule.applyAction(state, { type: 'SPIN_COACH' });
    const team = currentTeam(state);
    state = buildTeamModule.applyAction(state, { type: 'FORMATION', formation: state.teams[team].coach!.formation });
  }
  while (state.phase === 'spin' || state.phase === 'place') {
    state = buildTeamModule.applyAction(state, { type: 'SPIN' });
    const team = currentTeam(state);
    const teamBuild = state.teams[team];
    const slots = formationSlots(teamBuild.formation!);
    const free = emptySlots(teamBuild);
    const slot = free.find((index) => slots[index] === state.current!.position) ?? free.find((index) => positionSector[slots[index]] === positionSector[state.current!.position]) ?? free[0];
    state = buildTeamModule.applyAction(state, { type: 'PLACE', slot });
  }
  return state;
}

test('build-team: about 200 players, valid ratings, rare legends and coaches with real formations', () => {
  ok(footballPlayers.length >= 200, `Expected at least 200 players, got ${footballPlayers.length}.`);
  equal(new Set(footballPlayers.map((player) => player.id)).size, footballPlayers.length, 'Player ids must be unique.');
  ok(footballPlayers.every((player) => player.overall >= 60 && player.overall <= 99), 'Overall must be between 60 and 99.');
  ok(footballPlayers.filter((player) => player.legend).length >= 30, 'Expected at least 30 legends.');
  ok(footballPlayers.filter((player) => player.position === 'GOL').length >= 15, 'Expected enough goalkeepers.');
  ok(coaches.length >= 20, 'Expected at least 20 coaches.');
  ok(coaches.every((coach) => formations.some((formation) => formation.id === coach.formation)), 'Coach formation must exist.');
  ok(formations.every((formation) => formationSlots(formation.id).length === TEAM_SLOT_COUNT && formationSlots(formation.id).filter((slot) => slot === 'GOL').length === 1), 'Formations need 11 slots and one goalkeeper.');
});

test('build-team: out of position costs rating and goalkeepers do not swap', () => {
  const keeper = footballPlayers.find((player) => player.position === 'GOL')!;
  const striker = footballPlayers.find((player) => player.position === 'ATA')!;
  equal(slotRating(striker, 'ATA'), striker.overall);
  ok(slotRating(striker, 'PD') < striker.overall, 'Neighbour position loses a bit.');
  ok(slotRating(striker, 'ZAG') < slotRating(striker, 'PD'), 'Far position loses more.');
  equal(slotRating(striker, 'GOL'), WRONG_GOALKEEPER_RATING);
  equal(slotRating(keeper, 'ATA'), WRONG_GOALKEEPER_RATING);
});

test('build-team: solo fills 11 slots with no repeated player and ends after the summary', () => {
  let state: TeamState = build(['Ana']);
  equal(state.phase, 'lineups');
  const team = state.teams.Ana;
  equal(team.lineup.filter(Boolean).length, TEAM_SLOT_COUNT);
  equal(new Set(team.lineup.map((player) => player!.id)).size, TEAM_SLOT_COUNT, 'No player twice.');
  const keeperSlot = formationSlots(team.formation!).indexOf('GOL');
  equal(team.lineup[keeperSlot]!.position, 'GOL', 'Roulette only draws players for open sectors, so a goalkeeper always comes.');
  const ratings = teamRatings(team);
  ok(ratings.overall >= 70 && ratings.overall <= 99, `Overall out of range: ${ratings.overall}`);
  equal(ratings.bonus, 2, 'Favourite formation gives +2.');
  state = buildTeamModule.applyAction(state, { type: 'NEXT' });
  ok(buildTeamModule.isFinished(state), 'Solo ends after the lineup.');
  equal(state.matches.length, 0);
  equal(finalRanking(state)[0].playerId, 'Ana');
});

test('build-team: two teams play one match with a winner (penalties on a draw), same result on every phone', () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const state = build(['Ana', 'Bia'], seed);
    equal(state.matches.length, 1);
    const match = state.matches[0];
    ok(match.winner === 'Ana' || match.winner === 'Bia', 'Knockout needs a winner.');
    if (match.homeGoals === match.awayGoals) ok(match.penalties, 'A draw goes to penalties.');
    equal(match.events.filter((event) => event.kind === 'goal').length, match.homeGoals + match.awayGoals);
    const again = build(['Ana', 'Bia'], seed);
    equal(JSON.stringify(again.matches), JSON.stringify(state.matches), 'Same seed, same match.');
  }
});

test('build-team: league is all against all and the table adds up', () => {
  equal(leagueRounds(['A', 'B', 'C', 'D']).flat().length, 6);
  equal(leagueRounds(['A', 'B', 'C']).flat().length, 3);
  let state = build(['Ana', 'Bia', 'Caio', 'Duda', 'Edu']);
  equal(state.matches.length, 10);
  const table = leagueTable(state);
  ok(table.every((row) => row.played === 4), 'Everyone plays everyone once.');
  const goals = state.matches.reduce((sum, match) => sum + match.homeGoals + match.awayGoals, 0);
  equal(table.reduce((sum, row) => sum + row.goalsFor, 0), goals);
  state = buildTeamModule.applyAction(state, { type: 'NEXT' });
  equal(state.phase, 'match');
  while (state.phase === 'match') state = buildTeamModule.applyAction(state, { type: 'NEXT' });
  ok(buildTeamModule.isFinished(state), 'Finishes after the last round.');
  equal(finalRanking(state)[0].playerId, table[0].team);
});

test('build-team: goals per match look like football', () => {
  let goals = 0;
  let games = 0;
  for (let seed = 1; seed <= 15; seed += 1) {
    const state = build(['A', 'B', 'C', 'D'], seed);
    for (const match of state.matches) {
      goals += match.homeGoals + match.awayGoals;
      games += 1;
    }
  }
  const average = goals / games;
  ok(average > 1.2 && average < 4.5, `Average goals per match out of range: ${average.toFixed(2)}`);
});

test('build-team: photos point to known people over https', () => {
  const ids = new Set([...footballPlayers.map((player) => player.id), ...coaches.map((coach) => coach.id)]);
  for (const [id, url] of Object.entries(footballImages)) {
    ok(ids.has(id), `Photo for unknown id ${id}.`);
    ok(url.startsWith('https://'), `Photo must use https: ${id}`);
  }
});

test('build-team: mystery mode is kept in the config', () => {
  const state = buildTeamModule.createInitialState({ rerolls: 0, hideOveralls: true }, ['Ana'], { random: seeded(2) });
  equal(state.config.hideOveralls, true);
  equal(buildTeamModule.createInitialState({ rerolls: 0 }, ['Ana']).config.hideOveralls, false);
});

test('build-team: solo cup has 4 groups, a full bracket and one champion', () => {
  equal(new Set(cupTeamNames).size, cupTeamNames.length, 'Cup team names must be unique.');
  for (let seed = 1; seed <= 20; seed += 1) {
    const state = buildTeamModule.applyAction(build(['Ana'], seed), { type: 'START_CUP' });
    equal(state.phase, 'cup');
    const cup = state.cup!;
    equal(new Set(cup.groups.flat()).size, 16, 'Sixteen different teams.');
    equal(cup.groups[0][0], 'Ana');
    equal(CUP_STAGES.map((_, stage) => stageMatches(cup, stage).length).join(), '8,8,8,4,2,1');
    const own = new Set(state.teams.Ana.lineup.map((player) => player!.id));
    for (const name of cup.groups.flat().slice(1)) {
      const ids = cup.teams[name].lineup.map((player) => player!.id);
      equal(new Set(ids).size, TEAM_SLOT_COUNT, 'Rivals have 11 different players.');
      ok(ids.every((id) => !own.has(id)), 'Rivals never use a player of the team.');
    }
    const through = cup.groups.flatMap((_, group) => groupTable(cup, group).slice(0, 2).map((row) => row.team)).sort().join();
    equal(stageMatches(cup, 3).flatMap((match) => [match.home, match.away]).sort().join(), through, 'Top two of each group go through.');
    ok(stageMatches(cup, 3).concat(stageMatches(cup, 4), stageMatches(cup, 5)).every((match) => match.winner), 'Knockout matches need a winner.');
    equal(groupTable(cup, 0, -1)[0].played, 0, 'Table starts empty.');
  }
});

test('build-team: the cup goes on until the team is out or champion, and can be played again', () => {
  const verdicts = new Set<string>();
  for (let seed = 1; seed <= 80; seed += 1) {
    let state = buildTeamModule.applyAction(build(['Ana'], seed), { type: 'START_CUP' });
    let played = 0;
    while (state.phase !== 'final') {
      if (state.phase === 'cup') ok(cupMatchOf(state.cup!, 'Ana'), 'There is always a next rival.');
      if (state.phase === 'cup-match') played += 1;
      state = buildTeamModule.applyAction(state, { type: 'NEXT' });
    }
    equal(played, lastStageOf(state.cup!, 'Ana') + 1);
    equal(cupVerdict(state.cup!, 'Ana') === 'Campeão da Copa!', state.cup!.champion === 'Ana');
    verdicts.add(cupVerdict(state.cup!, 'Ana'));
    const again = buildTeamModule.applyAction(state, { type: 'START_CUP' });
    equal(again.phase, 'cup');
    equal(again.cup!.number, 2);
    ok(JSON.stringify(again.cup!.matches) !== JSON.stringify(state.cup!.matches), 'Another cup, other results.');
  }
  equal(verdicts.size, 5, 'Every ending can happen.');
  const pair = build(['Ana', 'Bia']);
  equal(buildTeamModule.applyAction(pair, { type: 'START_CUP' }), pair, 'The cup is only for solo.');
});
