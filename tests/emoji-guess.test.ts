import assert from 'node:assert/strict';
import { isEmojiPresenter, emojiPresenter } from '../src/games/emoji-guess/state';
import { emptyMatch, startMutation, playAgainMutation, parseJson } from '../src/online/match/sync';
import { isActor } from '../src/games/engine/types';
import test from 'node:test';
import { isRightTitle } from '../src/games/emoji-guess/answer';
import { emojiGuessRanking, guessPoints, turnOf } from '../src/games/emoji-guess/state';
import { mysteryItems, mysteryModule } from '../src/games/mystery/state';
import { songEmojiModule, songItems } from '../src/games/music/state';
import { groupUp } from '../src/games/engine/teams';
import { gameRegistry } from '../src/games/registry';
import { cleanTracks, pickPlaylists, playlistQuery } from '../src/games/music/deezer';
import { listenPoints, soundModule, soundRanking, soundTurn } from '../src/games/music/sound';

function ok(value: unknown, message: string) {
  if (!value) throw new Error(message);
}
function equal<T>(actual: T, expected: T, message = '') {
  if (actual !== expected) throw new Error(`${message} Expected ${String(expected)}, received ${String(actual)}`);
}

test('emoji content is unique and complete', () => {
  ok(mysteryItems.length >= 60, 'Need at least 60 movie riddles.');
  ok(songItems.length >= 60, 'Need at least 60 song riddles.');
  for (const items of [mysteryItems, songItems]) {
    equal(new Set(items.map((item) => item.answer.toLowerCase())).size, items.length, 'Repeated answer.');
    for (const item of items) ok(item.emoji.trim() && item.answer.trim() && item.hints.length >= 2, `${item.id} is incomplete.`);
  }
  ok(songItems.every((item) => item.opening?.startsWith('Gênero: ')), 'Songs show the genre from the start.');
});

test('emoji guess turns, hints and steals', () => {
  equal(guessPoints(0), 3);
  equal(guessPoints(1), 2);
  equal(guessPoints(3), 1);
  let state = mysteryModule.createInitialState({ turnsEach: 2, seconds: 0 }, ['Ana & Bia', 'Caio & Duda']);
  equal(state.items.length, 4, 'Each unit gets the chosen number of turns.');
  equal(turnOf(state), 'Ana & Bia');
  state = mysteryModule.applyAction(state, { type: 'BEGIN', now: 0 });
  state = mysteryModule.applyAction(state, { type: 'HINT' });
  state = mysteryModule.applyAction(state, { type: 'RIGHT' });
  state = mysteryModule.applyAction(state, { type: 'RIGHT' });
  equal(emojiGuessRanking(state)[0].points, 2, 'One hint = 2 points, counted once.');
  state = mysteryModule.applyAction(state, { type: 'NEXT' });
  equal(turnOf(state), 'Caio & Duda');
  state = mysteryModule.applyAction(state, { type: 'BEGIN', now: 0 });
  state = mysteryModule.applyAction(state, { type: 'MISS' });
  equal(state.phase, 'steal');
  state = mysteryModule.applyAction(state, { type: 'STEAL', player: 'Caio & Duda' });
  equal(state.outcome, 'missed', 'The turn owner cannot steal its own turn.');
  state = songEmojiModule.createInitialState({ turnsEach: 1, seconds: 30 }, ['Ana', 'Bia']);
  state = songEmojiModule.applyAction(state, { type: 'BEGIN', now: 1000 });
  equal(state.endsAt, 31000);
  state = songEmojiModule.applyAction(state, { type: 'MISS' });
  state = songEmojiModule.applyAction(state, { type: 'STEAL', player: 'Bia' });
  equal(emojiGuessRanking(state)[0].playerId, 'Bia');
});

test('typed titles ignore case, accents, punctuation, spaces and small typos', () => {
  const find = (answer: string) => {
    const item = [...mysteryItems, ...songItems].find((entry) => entry.answer === answer);
    if (!item) throw new Error(`${answer} not found.`);
    return item;
  };
  const right: Array<[string, string[]]> = [
    ['Monstros S.A.', ['Monstros S.A', 'Monstros SA', 'monstros sa', 'monstros s.a', ' MONSTROS  s a ', 'monstro sa', 'mosntros sa']],
    ['O Rei Leão', ['rei leao', 'o rei leao', 'Rei Leaõ']],
    ['Homem-Aranha', ['homem aranha', 'homemaranha', 'homen aranha']],
    ['Up: Altas Aventuras', ['up', 'altas aventuras', 'up altas aventuras']],
    ['E.T. o Extraterrestre', ['et', 'E.T.', 'et o extraterrestre']],
    ['Thor', ['tor']],
    ['Tom e Jerry', ['tom & jerry', 'tom jerry']],
    ['Round 6', ['round 6', 'raund 6', 'squid game']],
    ['Blue (Da Ba Dee)', ['blue']],
    ['Y.M.C.A.', ['ymca']],
    ["Hips Don't Lie", ['hips dont lie']]
  ];
  for (const [answer, guesses] of right) for (const guess of guesses) ok(isRightTitle(find(answer), guess), `"${guess}" should be ${answer}.`);
  const wrong: Array<[string, string[]]> = [
    ['Monstros S.A.', ['', '...', 'sa', 'minions', 'divertida mente']],
    ['Rio', ['roi', 'r']],
    ['Round 6', ['round 7']],
    ['Yellow', ['yellow submarine']]
  ];
  for (const [answer, guesses] of wrong) for (const guess of guesses) ok(!isRightTitle(find(answer), guess), `"${guess}" should not be ${answer}.`);
  for (const items of [mysteryItems, songItems]) {
    for (const item of items) {
      for (const other of items) {
        for (const name of [other.answer, ...(other.accept ?? [])]) equal(isRightTitle(item, name), item === other, `"${name}" for ${item.answer}.`);
      }
    }
  }
});

test('typed mode: the turn retries, rivals steal with one try each', () => {
  const players = ['Ana', 'Bia', 'Caio'];
  const begin = () => mysteryModule.applyAction(mysteryModule.createInitialState({ turnsEach: 1, seconds: 0, mode: 'typed' }, players), { type: 'BEGIN', now: 0 });
  let state = begin();
  state = mysteryModule.applyAction(state, { type: 'GUESS', text: 'xyzxyz' });
  equal(state.phase, 'guess', 'A wrong guess does not end the turn.');
  equal(state.wrong?.length, 1);
  state = mysteryModule.applyAction(state, { type: 'GUESS', text: state.items[0].answer.toUpperCase() });
  equal(state.outcome, 'right');
  equal(emojiGuessRanking(state)[0].points, 3);
  state = mysteryModule.applyAction(state, { type: 'NEXT' });
  equal(state.wrong, undefined, 'Wrong guesses are cleared on the next turn.');

  state = mysteryModule.applyAction(begin(), { type: 'MISS' });
  const answer = state.items[0].answer;
  equal(mysteryModule.applyAction(state, { type: 'GUESS', text: answer, player: 'Ana' }), state, 'The turn owner cannot steal.');
  state = mysteryModule.applyAction(state, { type: 'GUESS', text: 'xyzxyz', player: 'Bia' });
  equal(state.phase, 'steal');
  equal(mysteryModule.applyAction(state, { type: 'GUESS', text: answer, player: 'Bia' }), state, 'One try each.');
  equal(mysteryModule.applyAction(state, { type: 'GUESS', text: answer, player: 'Caio' }).scorer, 'Caio');
  state = mysteryModule.applyAction(state, { type: 'GUESS', text: 'xyzxyz', player: 'Caio' });
  equal(state.outcome, 'missed', 'Everyone tried: show the answer.');
});

test('trios keep everyone in a group', () => {
  equal(groupUp(['A', 'B', 'C', 'D', 'E', 'F', 'G'], 3).map((team) => team.length).join(','), '3,4');
  equal(groupUp(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 3).map((team) => team.length).join(','), '3,3,2');
});

test('new emoji games are registered offline and online', () => {
  for (const id of ['imagem-misteriosa', 'complete-a-musica']) {
    const game = gameRegistry.find((item) => item.id === id);
    ok(game && game.supportsLocal && game.supportsOnline, `${id} must be playable on one phone and online.`);
  }
});

test('deezer helpers pick editorial playlists and playable tracks', () => {
  equal(playlistQuery('sertanejo', '2000'), 'sertanejo anos 2000');
  equal(playlistQuery('funk', 'todas'), 'funk hits');
  const picked = pickPlaylists(
    [
      { id: 1, title: 'Funk Anos 2020', nb_tracks: 70, user: { name: 'Editores Deezer Brasil' } },
      { id: 2, title: 'Funk Anos 2010', nb_tracks: 50, user: { name: 'Editores Deezer Brasil' } },
      { id: 3, title: 'Funk anos 2010', nb_tracks: 5, user: { name: 'Alguém' } }
    ],
    '2010'
  );
  equal(picked[0].id, 2, 'Editorial playlist with the decade in the title comes first.');
  equal(picked.length, 2, 'Tiny playlists are skipped.');
  const tracks = cleanTracks([
    { id: 1, title: 'Song', preview: 'https://x/1.mp3', artist: { name: 'A' } },
    { id: 2, title: 'SONG', preview: 'https://x/2.mp3', artist: { name: 'B' } },
    { id: 3, title: 'Other', preview: '', artist: { name: 'C' } }
  ]);
  equal(tracks.length, 1, 'Repeated titles and tracks without preview are dropped.');
});

test('sound mode: listens lower the points and options include the answer', () => {
  const tracks = Array.from({ length: 10 }, (_, index) => ({ id: `t${index}`, title: `Música ${index}`, artist: 'X', preview: `https://p/${index}.mp3` }));
  equal(listenPoints(1), 3);
  equal(listenPoints(2), 2);
  equal(listenPoints(3), 1);
  let state = soundModule.createInitialState({ turnsEach: 2, tracks, label: 'Pop' }, ['Ana & Bia', 'Caio & Duda', 'Eva & Gil']);
  equal(state.rounds.length, 6);
  for (const round of state.rounds) {
    equal(round.options.length, 4);
    ok(round.options.includes(round.track.title), 'Answer must be an option.');
    equal(new Set(round.options).size, 4, 'Options must differ.');
    ok(round.startMs >= 0 && round.startMs + 5000 <= 30000, 'Snippet must fit the 30 s preview.');
  }
  const answer = state.rounds[0].track.title;
  state = soundModule.applyAction(state, { type: 'CHOOSE', option: answer });
  equal(state.phase, 'listen', 'Must listen before answering.');
  state = soundModule.applyAction(state, { type: 'PLAYED' });
  state = soundModule.applyAction(state, { type: 'PLAYED' });
  state = soundModule.applyAction(state, { type: 'CHOOSE', option: answer });
  equal(soundRanking(state)[0].playerId, 'Ana & Bia');
  equal(soundRanking(state)[0].points, 2);
  state = soundModule.applyAction(state, { type: 'NEXT' });
  equal(soundTurn(state), 'Caio & Duda');
});

test('spoken presenter: both games exclude the host, preserve retries, and allow steal validation', () => {
  for (const module of [mysteryModule, songEmojiModule]) {
    const config = { turnsEach: 2, seconds: 30, mode: 'spoken' as const, host: 'Ana' };
    let state = module.createInitialState(config, ['Ana', 'Bia', 'Caio']);
    assert.deepEqual(state.players, ['Bia', 'Caio']);
    assert.equal(state.items.length, 4);
    assert.equal(turnOf(state), 'Bia');
    assert.equal(emojiPresenter(state.config), 'Ana');
    assert.equal(isEmojiPresenter(state.config, 'Ana'), true);
    assert.equal(isEmojiPresenter(state.config, 'Bia'), false);
    assert.equal(isEmojiPresenter(state.config), true, 'One phone: the designated presenter controls it.');
    assert.equal(isActor(module.turn?.(state), 'Ana'), true);
    assert.equal(isActor(module.turn?.(state), 'Bia'), false);
    assert.equal(module.applyAction(state, { type: 'RIGHT' }), state, 'Cannot score before showing emojis.');
    state = module.applyAction(state, { type: 'BEGIN', now: 1000 });
    const id = state.items[0].id;
    state = module.applyAction(state, { type: 'SPOKEN_WRONG', id });
    state = module.applyAction(state, { type: 'SPOKEN_WRONG', id });
    assert.equal(state.spokenMisses, 2);
    assert.equal(state.phase, 'guess');
    assert.equal(state.endsAt, 31000);
    assert.equal(state.ledger.length, 0);
    assert.equal(module.applyAction(state, { type: 'SKIP_CONTENT', id }), state, 'No skipping after a failed guess.');
    state = module.applyAction(state, { type: 'HINT' });
    state = module.applyAction(state, { type: 'RIGHT' });
    assert.equal(state.scorer, 'Bia');
    assert.equal(state.gained, 2);
    state = module.applyAction(state, { type: 'NEXT' });
    assert.equal(state.spokenMisses, undefined);
    assert.equal(turnOf(state), 'Caio');
    state = module.applyAction(state, { type: 'BEGIN', now: 2000 });
    assert.equal(module.applyAction(state, { type: 'SPOKEN_WRONG', id }), state, 'Stale guess cannot mutate new content.');
    state = module.applyAction(state, { type: 'MISS' });
    assert.equal(isActor(module.turn?.(state), 'Ana'), true);
    assert.equal(isActor(module.turn?.(state), 'Bia'), false);
    assert.equal(module.applyAction(state, { type: 'STEAL', player: 'Ana' }), state, 'Presenter cannot take points.');
    state = module.applyAction(state, { type: 'STEAL', player: 'Bia' });
    assert.equal(state.gained, 1);
    assert.deepEqual(emojiGuessRanking(state).map(row => row.playerId), ['Bia', 'Caio']);
    assert.equal(emojiGuessRanking(state)[0].points, 3);
  }
});

test('presenter mode works with teams, rejects too few competitors, and preserves replay', () => {
  const config = { turnsEach: 2, seconds: 0, mode: 'spoken' as const, host: 'Ana' };
  assert.throws(() => mysteryModule.createInitialState(config, ['Ana', 'Bia']));
  assert.throws(() => mysteryModule.createInitialState(config, ['Ana & Bia', 'Caio & Davi']));
  const units = ['Bia & Caio', 'Davi & Eva'];
  const match = emptyMatch('imagem-misteriosa');
  const started = startMutation(mysteryModule, config, units)(match);
  assert.ok(started);
  const replay = playAgainMutation(mysteryModule)({ ...match, ...started });
  assert.ok(replay?.stateJson);
  const state = parseJson<ReturnType<typeof mysteryModule.createInitialState>>(replay!.stateJson!);
  assert.deepEqual(state?.players, units);
  assert.equal(state?.config.host, 'Ana');
  assert.equal(state?.items.length, 4);
  const typed = mysteryModule.createInitialState({ ...config, mode: 'typed' }, ['Ana', 'Bia']);
  assert.equal(emojiPresenter(typed.config), undefined, 'A typed match ignores a stale presenter selection.');
  assert.deepEqual(typed.players, ['Ana', 'Bia']);
  assert.equal(mysteryModule.turn?.(typed), undefined);
});

test('neutral replacement remains available before any spoken guess', () => {
  const config = { turnsEach: 2, seconds: 30, mode: 'spoken' as const, host: 'Ana' };
  let state = songEmojiModule.createInitialState(config, ['Bia','Caio']);
  state = songEmojiModule.applyAction(state, {type:'BEGIN', now:10});
  const next = songEmojiModule.applyAction(state,{type:'SKIP_CONTENT', id:state.items[0].id});
  assert.notEqual(next.items[0].id,state.items[0].id);
  assert.equal(next.index,state.index);
  assert.equal(next.endsAt,undefined);
  assert.equal(next.config.host,'Ana');
  assert.deepEqual(next.ledger,state.ledger);
});
