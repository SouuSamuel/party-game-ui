import test from 'node:test';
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
