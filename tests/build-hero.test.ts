import test from 'node:test';
import { buildCharacters, buildStats, charactersFor } from '../src/games/build-hero/content';
import { BUILD_SLOT_COUNT, buildHeroModule, buildTotal, currentChooser, currentTeam, finalRanking, isPerfectBuild, type BuildSlots, type BuildState } from '../src/games/build-hero/state';
import { teamName } from '../src/games/engine/teams';
import { buildCharacterImages } from '../src/games/build-hero/images';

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

function playAll(state: BuildState) {
  let current = state;
  while (current.phase === 'spin' || current.phase === 'place') {
    current = buildHeroModule.applyAction(current, { type: 'SPIN' });
    const team = currentTeam(current);
    const free = buildStats.find((stat) => !current.builds[team]?.[stat.id]);
    current = buildHeroModule.applyAction(current, { type: 'PLACE', stat: free!.id });
  }
  return current;
}

test('build-hero: enough characters with valid ratings in both universes', () => {
  for (const universe of ['animes', 'herois'] as const) {
    const pool = charactersFor(universe);
    ok(pool.length >= 60, `${universe} needs at least 60 characters, got ${pool.length}.`);
    equal(new Set(pool.map((character) => character.name.toLowerCase())).size, pool.length, `Duplicate name in ${universe}.`);
  }
  equal(new Set(buildCharacters.map((character) => character.id)).size, buildCharacters.length, 'Duplicate id.');
  for (const character of buildCharacters) {
    for (const stat of buildStats) {
      const value = character.stats[stat.id];
      ok(Number.isInteger(value) && value >= 1 && value <= 10, `${character.name} ${stat.id} must be 1..10.`);
    }
  }
});

test('build-hero: solo match fills 5 attributes each and ranks by total', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  const start = buildHeroModule.createInitialState({ universe: 'animes', rerolls: 1, teams: players.map((p) => [p]) }, players, { random: seeded() });
  equal(start.phase, 'spin');
  equal(currentTeam(start), 'Ana');
  const end = playAll(start);
  equal(end.phase, 'reveal');
  for (const player of players) equal(Object.keys(end.builds[player]).length, BUILD_SLOT_COUNT, `${player} slots.`);
  const ranking = finalRanking(end);
  equal(ranking[0].points, Math.max(...players.map((p) => buildTotal(end.builds[p]))));
  // Reveal goes from lowest to highest; the last one is the winner.
  equal(end.revealOrder.length, players.length);
  equal(buildTotal(end.builds[end.revealOrder[end.revealOrder.length - 1]]), ranking[0].points);
  let state = end;
  for (let index = 0; index < players.length; index += 1) state = buildHeroModule.applyAction(state, { type: 'NEXT' });
  ok(buildHeroModule.isFinished(state), 'Should finish after revealing everyone.');
  // No character drawn twice.
  const used = buildHeroModule.usedContentIds?.(end) ?? [];
  equal(new Set(used).size, used.length, 'Repeated character.');
});

test('build-hero: a filled attribute cannot be replaced and rerolls are limited', () => {
  let state = buildHeroModule.createInitialState({ universe: 'herois', rerolls: 1, teams: [['Ana']] }, ['Ana'], { random: seeded(3) });
  state = buildHeroModule.applyAction(state, { type: 'SPIN' });
  const first = state.current!;
  state = buildHeroModule.applyAction(state, { type: 'REROLL' });
  ok(state.current!.id !== first.id, 'Reroll should draw another character.');
  equal(buildHeroModule.applyAction(state, { type: 'REROLL' }), state, 'Second reroll must be ignored.');
  state = buildHeroModule.applyAction(state, { type: 'PLACE', stat: 'forca' });
  state = buildHeroModule.applyAction(state, { type: 'SPIN' });
  equal(buildHeroModule.applyAction(state, { type: 'PLACE', stat: 'forca' }), state, 'Filled slot must stay.');
});

test('build-hero: team members take turns choosing', () => {
  const teams = [['Ana', 'Bia'], ['Caio', 'Duda', 'Edu']];
  const units = teams.map(teamName);
  let state = buildHeroModule.createInitialState({ universe: 'animes', rerolls: 0, teams }, units, { random: seeded(5) });
  const choosers: string[] = [];
  while (state.phase === 'spin') {
    choosers.push(currentChooser(state));
    state = buildHeroModule.applyAction(state, { type: 'SPIN' });
    const team = currentTeam(state);
    const free = buildStats.find((stat) => !state.builds[team]?.[stat.id]);
    state = buildHeroModule.applyAction(state, { type: 'PLACE', stat: free!.id });
  }
  equal(choosers.slice(0, 6).join(','), 'Ana,Caio,Bia,Duda,Ana,Edu');
  equal(finalRanking(state).length, 2);
});

test('build-hero: pictures point to known characters over https', () => {
  const ids = new Set(buildCharacters.map((character) => character.id));
  for (const [id, url] of Object.entries(buildCharacterImages)) {
    ok(ids.has(id), `Picture for unknown character ${id}.`);
    ok(/^https:\/\//.test(url), `${id} picture must be https.`);
  }
  ok(Object.keys(buildCharacterImages).length >= 120, 'Most characters should have a picture.');
});

test('build-hero: 50/50 is possible in both universes and only counts when every rating is 10', () => {
  for (const universe of ['animes', 'herois'] as const) {
    const pool = charactersFor(universe);
    const used = new Set<string>();
    const slots: BuildSlots = {};
    for (const stat of buildStats) {
      const pick = pool.find((character) => character.stats[stat.id] === 10 && !used.has(character.id));
      ok(pick, `${universe} has no character rated 10 in ${stat.id}.`);
      used.add(pick!.id);
      slots[stat.id] = pick;
    }
    ok(isPerfectBuild(slots), `${universe}: five 10s must be perfect.`);
    const weak = pool.find((character) => character.stats.forca < 10)!;
    ok(!isPerfectBuild({ ...slots, forca: weak }), 'A 9 or less is not perfect.');
    ok(!isPerfectBuild({ ...slots, qi: undefined }), 'An empty attribute is not perfect.');
  }
  ok(!isPerfectBuild(undefined), 'No build is not perfect.');
});
