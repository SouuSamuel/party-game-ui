import test from 'node:test';
import { isActor, isHiddenFrom, isInUnit, type GameModule } from '../src/games/engine/types';
import { teamName } from '../src/games/engine/teams';
import { mostLikelyModule, type MostLikelyState } from '../src/games/most-likely/state';
import { mostLikelyCategories } from '../src/games/most-likely/content';

const allCategories = mostLikelyCategories.map((category) => category.id);
import { whoAmIModule, turnPlayer, type WhoAmIState } from '../src/games/who-am-i/state';
import { clueModule, turnExplainer, turnTeam, type ClueState } from '../src/games/clue/state';
import { doubtModule, type DoubtState } from '../src/games/writing/doubt';
import { storyModule, type StoryState } from '../src/games/writing/story';
import { quizModule } from '../src/games/quiz/state';
import {
  applyMutation,
  canCommit,
  choiceMutation,
  dispatchMutation,
  emptyMatch,
  ENGINE_ONLINE_GAMES,
  nextHostCandidate,
  normalizeMatch,
  parseJson,
  playAgainMutation,
  resetMutation,
  sameMatchInstance,
  startMutation,
  type MatchMutation,
  type OnlineMatch,
} from '../src/online/match/sync';
import { buildHeroModule, type BuildState } from '../src/games/build-hero/state';
import { gameRegistry } from '../src/games/registry';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}

function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

/** Applies a mutation like the room transaction does; throws unless it commits. */
function run(match: OnlineMatch, uid: string, mutation: MatchMutation, seenSeq = match.seq) {
  const result = applyMutation(match, uid, seenSeq, mutation);
  if (result.status !== 'committed') throw new Error(`Expected commit, got ${result.status}`);
  return result.match;
}

function stateOf<S>(match: OnlineMatch) {
  const state = parseJson<S>(match.stateJson);
  if (state === undefined) throw new Error('No state');
  return state;
}

test('own quick taps commit, a rival tap on an old view is stale', () => {
  let match = emptyMatch('mais-provavel');
  match = run(match, 'ana', choiceMutation('a', '1'));
  match = run(match, 'ana', choiceMutation('b', '1'), 0);
  equal(match.seq, 2);
  ok(canCommit(match, 0, 'ana'), 'my own newer commits do not block me');
  ok(!canCommit(match, 0, 'bia'), 'someone else saw an old version');
  equal(applyMutation(match, 'bia', 1, choiceMutation('c', '1')).status, 'stale');
  equal(applyMutation(match, 'bia', 2, choiceMutation('a', '1')).status, 'unchanged');
});

test('queued parallel actions cannot cross game, replay or reset boundaries', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  const original = run(emptyMatch('mais-provavel'), 'host', startMutation(mostLikelyModule, { rounds: 2, mode: 'secret', categories: allCategories }, players));
  equal(sameMatchInstance(original, run(original, 'ana', choiceMutation('x', '1'))), true);
  equal(sameMatchInstance(original, emptyMatch('mais-provavel')), false);
  equal(sameMatchInstance(original, run(original, 'host', playAgainMutation(mostLikelyModule))), false);
  equal(sameMatchInstance(original, run(original, 'host', resetMutation(mostLikelyModule))), false);
  equal(sameMatchInstance(original, { ...original, seq: 0 }), false);
  equal(sameMatchInstance(original, normalizeMatch(JSON.parse(JSON.stringify(original)), 'mais-provavel')!), true);
});

test('two phones pressing Next on the same view only advance once', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  let match = run(emptyMatch('mais-provavel'), 'host', startMutation(mostLikelyModule, { rounds: 3, mode: 'quick', categories: allCategories }, players));
  const seen = match.seq;
  match = run(match, 'ana', dispatchMutation(mostLikelyModule, { type: 'START_VOTING' }), seen);
  equal(applyMutation(match, 'bia', seen, dispatchMutation(mostLikelyModule, { type: 'START_VOTING' })).status, 'stale');
  equal(stateOf<MostLikelyState>(match).round, 1);
});

test('a secret vote online: only the voter sees and acts, everyone else waits', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  let match = run(emptyMatch('mais-provavel'), 'host', startMutation(mostLikelyModule, { rounds: 2, mode: 'secret', categories: allCategories }, players));
  match = run(match, 'ana', dispatchMutation(mostLikelyModule, { type: 'START_VOTING' }));
  for (const voter of players) {
    let state = stateOf<MostLikelyState>(match);
    const gate = mostLikelyModule.turn?.(state);
    ok(isActor(gate, voter) && !isHiddenFrom(gate, voter), `${voter} plays`);
    for (const other of players.filter((name) => name !== voter)) ok(isHiddenFrom(gate, other) && !isActor(gate, other), `${other} waits`);
    match = run(match, voter, dispatchMutation(mostLikelyModule, { type: 'READY' }));
    state = stateOf<MostLikelyState>(match);
    const target = players.find((name) => name !== voter) ?? '';
    match = run(match, voter, dispatchMutation(mostLikelyModule, { type: 'VOTE', target }));
  }
  const state = stateOf<MostLikelyState>(match);
  equal(state.phase, 'reveal');
  equal(mostLikelyModule.turn?.(state), undefined, 'reveal is shared');
});

test('play again avoids repeats and reset goes back to the settings', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  let match = run(emptyMatch('mais-provavel'), 'host', startMutation(mostLikelyModule, { rounds: 5, mode: 'quick', categories: allCategories }, players));
  const first = stateOf<MostLikelyState>(match).prompts.map((prompt) => prompt.id);
  match = run(match, 'bia', playAgainMutation(mostLikelyModule as GameModule<MostLikelyState, unknown, unknown>));
  const second = stateOf<MostLikelyState>(match).prompts.map((prompt) => prompt.id);
  ok(second.every((id) => !first.includes(id)), 'new prompts');
  ok(first.every((id) => match.usedIds.includes(id)), 'remembers used prompts');
  match = run(match, 'bia', resetMutation(mostLikelyModule as GameModule<MostLikelyState, unknown, unknown>));
  equal(match.stateJson, null);
});

test('JSON state keeps undefined-free data and survives Firestore-style normalization', () => {
  const match = normalizeMatch({ gameId: 'duvido', seq: 3, stateJson: '{"a":1}', recent: [{ seq: 3, uid: 'x' }, { bad: true }] }, 'duvido');
  ok(match, 'normalized');
  equal(match?.recent.length, 1);
  equal(match?.choices && Object.keys(match.choices).length, 0);
  equal(normalizeMatch(null, 'duvido'), undefined);
});

test('group names count for every member', () => {
  const unit = teamName(['Ana', 'Bia']);
  ok(isInUnit(unit, 'Ana') && isInUnit(unit, 'Bia') && !isInUnit(unit, 'Caio'), 'pair members');
  ok(isInUnit(teamName(['Ana', 'Bia', 'Caio']), 'Bia'), 'trio member');
});

test('Quem Sou Eu hides the identity only from the player of the turn', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  let state: WhoAmIState = whoAmIModule.createInitialState({ seconds: 60, turnsPerPlayer: 1, categories: [] }, players);
  state = whoAmIModule.applyAction(state, { type: 'START', now: 0 });
  const gate = whoAmIModule.turn?.(state);
  const player = turnPlayer(state);
  ok(isHiddenFrom(gate, player) && !isActor(gate, player), 'guesser sees nothing and cannot mark');
  for (const other of players.filter((name) => name !== player)) ok(!isHiddenFrom(gate, other) && isActor(gate, other), `${other} sees and marks`);
});

test('Mega Resenha hides the card from the explainer team mates only', () => {
  let state: ClueState = clueModule.createInitialState({ mode: 'livre', teams: 2, seconds: 60, turnsPerTeam: 1, skipPenalty: false }, ['Ana', 'Bia', 'Caio', 'Duda']);
  state = clueModule.applyAction(state, { type: 'START', now: 0 });
  const gate = clueModule.turn?.(state);
  const explainer = turnExplainer(state);
  ok(isActor(gate, explainer) && !isHiddenFrom(gate, explainer), 'explainer sees the card');
  const mates = turnTeam(state).members.filter((member) => member !== explainer);
  for (const mate of mates) ok(isHiddenFrom(gate, mate), 'team mate guesses');
  const rivals = state.teams.flatMap((team) => team.members).filter((member) => member !== explainer && !mates.includes(member));
  for (const rival of rivals) ok(!isHiddenFrom(gate, rival) && !isActor(gate, rival), 'rival watches');
});

test('Duvido: only the caller bids, the group (not the performer) counts', () => {
  let state: DoubtState = doubtModule.createInitialState({ rounds: 1, seconds: 30 }, ['Ana', 'Bia', 'Caio']);
  const bidder = state.players[state.turn];
  ok(isActor(doubtModule.turn?.(state), bidder), 'turn player bids');
  ok(!isActor(doubtModule.turn?.(state), state.players.find((name) => name !== bidder) ?? ''), 'others wait');
  state = doubtModule.applyAction(state, { type: 'BID', value: 3 });
  state = doubtModule.applyAction(state, { type: 'DOUBT', now: 0 });
  const gate = doubtModule.turn?.(state);
  ok(!isActor(gate, bidder), 'performer does not count own items');
  ok(isActor(gate, state.doubter ?? ''), 'doubter counts');
});

test('História Maluca shows each line only to its author', () => {
  let state: StoryState = storyModule.createInitialState({ laps: 1 }, ['Ana', 'Bia', 'Caio']);
  state = storyModule.applyAction(state, { type: 'START' });
  const gate = storyModule.turn?.(state);
  ok(isActor(gate, 'Ana') && isHiddenFrom(gate, 'Bia'), 'Ana writes alone');
});

test('shared games have no turn gate', () => {
  const state = quizModule.createInitialState({ rounds: 3 } as never, ['Ana', 'Bia']);
  equal(quizModule.turn?.(state), undefined);
});

test('a present player takes over when the host is gone', () => {
  const now = 100_000;
  const participants = [
    { uid: 'host', status: 'online', lastSeenAt: now - 60_000, joinedAt: 1 },
    { uid: 'bia', status: 'online', lastSeenAt: now - 1_000, joinedAt: 3 },
    { uid: 'ana', status: 'online', lastSeenAt: now - 2_000, joinedAt: 2 },
    { uid: 'caio', status: 'offline', lastSeenAt: now, joinedAt: 0 },
  ];
  equal(nextHostCandidate(participants, 'host', now), 'ana');
  equal(nextHostCandidate([{ ...participants[0], lastSeenAt: now }, participants[1]], 'host', now), undefined);
});

test('every game can be played online', () => {
  for (const game of gameRegistry) ok(game.supportsOnline, `${game.id} online`);
  for (const id of ENGINE_ONLINE_GAMES) ok(gameRegistry.some((game) => game.id === id), `${id} exists`);
});

test('parallel actions: two phones spin on the same view and both count', () => {
  const players = ['Ana', 'Bia'];
  const config = { universe: 'animes' as const, rerolls: 0, teams: [['Ana'], ['Bia']], together: true };
  let match = run(emptyMatch('monte-personagem'), 'host', startMutation(buildHeroModule, config, players));
  for (const team of players) {
    const action = { type: 'TEAM' as const, team, step: 0, move: { type: 'SPIN' as const } };
    ok(buildHeroModule.isParallel?.(action), 'team moves are parallel');
    const result = applyMutation(match, team, null, dispatchMutation(buildHeroModule, action));
    if (result.status !== 'committed') throw new Error(`Expected commit, got ${result.status}`);
    match = result.match;
    equal(applyMutation(match, team, null, dispatchMutation(buildHeroModule, action)).status, 'unchanged', 'repeated tap');
  }
  const state = stateOf<BuildState>(match);
  ok(state.hands.Ana && state.hands.Bia && state.hands.Ana.id !== state.hands.Bia.id, 'each one has their own character');
});
