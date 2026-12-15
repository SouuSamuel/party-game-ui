import test from 'node:test';
import { cleanTracks, linkProblemMessage, parseDeezerLink, sourceFromUrl } from '../src/games/music/deezer';
import { MAX_RECENT_PLAYLISTS, rememberPlaylist, type RecentPlaylist } from '../src/games/music/recent';
import { gameRegistry } from '../src/games/registry';

function equal(actual: unknown, expected: unknown, message = '') {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${message} Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
}

test('the music game is called Adivinhe a Música', () => {
  const game = gameRegistry.find((item) => item.id === 'complete-a-musica');
  equal(game?.name, 'Adivinhe a Música');
});

test('reads Deezer playlist and album links in every common shape', () => {
  const playlist = { source: { kind: 'playlist', id: '1111141961' } } as const;
  equal(parseDeezerLink('https://www.deezer.com/br/playlist/1111141961'), playlist);
  equal(parseDeezerLink('https://www.deezer.com/playlist/1111141961?utm_source=deezer&utm_medium=web'), playlist);
  equal(parseDeezerLink('deezer.com/pt-br/playlist/1111141961'), playlist);
  equal(parseDeezerLink('Ouça Top Brazil no Deezer! https://www.deezer.com/br/playlist/1111141961 '), playlist);
  equal(parseDeezerLink('1111141961'), playlist);
  equal(parseDeezerLink('https://www.deezer.com/en/album/302127'), { source: { kind: 'album', id: '302127' } });
  equal(sourceFromUrl('{"url":"https://www.deezer.com/br/playlist/42424242"}'), { kind: 'playlist', id: '42424242' });
});

test('short share links are resolved later, other services get a clear message', () => {
  equal(parseDeezerLink('https://link.deezer.com/s/30ABCdef'), { shortUrl: 'https://link.deezer.com/s/30ABCdef' });
  equal(parseDeezerLink('Escute: https://deezer.page.link/AbCd123'), { shortUrl: 'https://deezer.page.link/AbCd123' });
  equal(parseDeezerLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'), { problem: 'spotify' });
  equal(parseDeezerLink('https://youtube.com/playlist?list=PL123'), { problem: 'youtube' });
  equal(parseDeezerLink('https://music.youtube.com/playlist?list=PL123'), { problem: 'youtube' });
  equal(parseDeezerLink('   '), { problem: 'empty' });
  equal(parseDeezerLink('https://www.deezer.com/br/artist/27'), { problem: 'unknown' });
  for (const problem of ['empty', 'spotify', 'youtube', 'apple', 'short', 'unknown'] as const) {
    if (!linkProblemMessage(problem)) throw new Error(`No message for ${problem}`);
  }
});

test('playlists keep only tracks with a preview, one per title', () => {
  const tracks = cleanTracks([
    { id: 1, title: 'Evidências', preview: 'a.mp3', artist: { name: 'Chitãozinho & Xororó' } },
    { id: 2, title: 'Evidencias (Ao Vivo)', title_short: 'Evidencias', preview: 'b.mp3' },
    { id: 3, title: 'Sem trecho', preview: '' },
    { id: 4, title: 'Bloqueada', preview: 'c.mp3', readable: false }
  ]);
  equal(tracks.map((track) => track.id), ['1']);
});

test('recent playlists stay unique, newest first, at most 5', () => {
  let list: RecentPlaylist[] = [];
  for (let index = 0; index < 7; index += 1) list = rememberPlaylist(list, { kind: 'playlist', id: String(index), title: `P${index}`, playable: 10 });
  equal(list.length, MAX_RECENT_PLAYLISTS);
  list = rememberPlaylist(list, { kind: 'playlist', id: '4', title: 'P4 nova', playable: 12 });
  equal(list.map((item) => item.id), ['4', '6', '5', '3', '2']);
  equal(list[0].title, 'P4 nova');
});
