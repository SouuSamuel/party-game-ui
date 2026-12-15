/**
 * Song previews for "Complete a Música" (sound mode), from Deezer's public API:
 * no account, no key. We search public playlists for "<genre> <decade>", prefer Deezer's own
 * editorial playlists, and keep tracks that have a 30-second preview.
 * Needs internet (the rest of the app works offline).
 */
export type SoundTrack = { id: string; title: string; artist: string; preview: string };

export const soundGenres: ReadonlyArray<{ id: SoundGenreId; name: string; query: string; match: RegExp; intl?: boolean }> = [
  { id: 'sertanejo', name: 'Sertanejo', query: 'sertanejo', match: /sertanej/i },
  { id: 'funk', name: 'Funk', query: 'funk', match: /funk/i },
  { id: 'pagode', name: 'Pagode e samba', query: 'pagode', match: /pagode|samba/i },
  { id: 'mpb', name: 'MPB', query: 'mpb', match: /mpb/i },
  { id: 'rock-br', name: 'Rock nacional', query: 'rock nacional', match: /rock/i },
  { id: 'pop-br', name: 'Pop nacional', query: 'pop brasil', match: /pop/i },
  { id: 'forro', name: 'Forró e piseiro', query: 'forró', match: /forr[oó]|piseiro/i },
  { id: 'axe', name: 'Axé', query: 'axé', match: /ax[eé]|carnaval/i },
  { id: 'pop', name: 'Pop internacional', query: 'pop', match: /pop/i, intl: true },
  { id: 'rock', name: 'Rock internacional', query: 'rock', match: /rock/i, intl: true },
  { id: 'rap', name: 'Rap e trap', query: 'rap', match: /rap|trap|hip.?hop/i },
  { id: 'eletronica', name: 'Eletrônica', query: 'eletrônica', match: /eletr[oô]n|electr|dance|house/i }
];

export const soundDecades = [
  { id: 'todas', name: 'Todas', query: 'hits', tag: '' },
  { id: '80', name: 'Anos 80', query: 'anos 80', tag: '80' },
  { id: '90', name: 'Anos 90', query: 'anos 90', tag: '90' },
  { id: '2000', name: 'Anos 2000', query: 'anos 2000', tag: '2000' },
  { id: '2010', name: 'Anos 2010', query: 'anos 2010', tag: '2010' },
  { id: 'atuais', name: 'Atuais', query: 'atuais', tag: '' }
] as const;

export type SoundGenreId = 'sertanejo' | 'funk' | 'pagode' | 'mpb' | 'rock-br' | 'pop-br' | 'forro' | 'axe' | 'pop' | 'rock' | 'rap' | 'eletronica';
export type SoundDecadeId = (typeof soundDecades)[number]['id'];

export type PlaylistCandidate = { id: number; title: string; nb_tracks: number; user?: { name?: string } };

const API = 'https://api.deezer.com';
export const MIN_TRACKS = 12;

export function playlistQuery(genreId: SoundGenreId, decadeId: SoundDecadeId) {
  const genre = soundGenres.find((item) => item.id === genreId) ?? soundGenres[0];
  const decade = soundDecades.find((item) => item.id === decadeId) ?? soundDecades[0];
  // International genres search English titles ("pop 90s"), so Brazilian lists don't win.
  const decadeQuery = genre.intl && decade.tag ? `${decade.tag}s` : decade.query;
  return `${genre.query} ${decadeQuery}`.trim();
}

/** Ranks search results: title with the genre, editorial, title with the decade, then size. */
export function scorePlaylist(candidate: PlaylistCandidate, decadeId: SoundDecadeId, genreId?: SoundGenreId) {
  if (candidate.nb_tracks < MIN_TRACKS) return -1;
  const decade = soundDecades.find((item) => item.id === decadeId);
  const genre = soundGenres.find((item) => item.id === genreId);
  const genreHit = genre && genre.match.test(candidate.title) ? 200 : 0;
  const editorial = /deezer/i.test(candidate.user?.name ?? '') ? 100 : 0;
  const tagged = decade?.tag && new RegExp(`\\b${decade.tag}\\b`).test(candidate.title) ? 50 : 0;
  return genreHit + editorial + tagged + Math.min(candidate.nb_tracks, 100) / 10;
}

export function pickPlaylists(candidates: readonly PlaylistCandidate[], decadeId: SoundDecadeId, max = 2, genreId?: SoundGenreId) {
  return candidates
    .map((candidate) => ({ candidate, score: scorePlaylist(candidate, decadeId, genreId) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((item) => item.candidate);
}

type RawTrack = { id: number; title_short?: string; title: string; preview?: string; readable?: boolean; artist?: { name?: string } };

/** Keeps playable tracks, one per title (case/accents ignored). */
export function cleanTracks(raw: readonly RawTrack[]): SoundTrack[] {
  const seen = new Set<string>();
  const result: SoundTrack[] = [];
  for (const track of raw) {
    if (!track.preview || track.readable === false) continue;
    const title = (track.title_short || track.title).trim();
    const key = title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);
    result.push({ id: String(track.id), title, artist: track.artist?.name ?? '', preview: track.preview });
  }
  return result;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as T & { error?: { message?: string } };
  if (body && typeof body === 'object' && 'error' in body && body.error) throw new Error(body.error.message ?? 'Deezer error');
  return body;
}

/** Loads playable tracks for a genre and decade. Throws with a friendly message when offline or empty. */
export async function loadSoundTracks(genreId: SoundGenreId, decadeId: SoundDecadeId): Promise<SoundTrack[]> {
  let playlists: PlaylistCandidate[];
  try {
    const search = await getJson<{ data?: PlaylistCandidate[] }>(`${API}/search/playlist?q=${encodeURIComponent(playlistQuery(genreId, decadeId))}&limit=25`);
    playlists = pickPlaylists(search.data ?? [], decadeId, 2, genreId);
  } catch {
    throw new Error('Não consegui buscar as músicas. Confira a internet e tente de novo.');
  }
  const tracks: RawTrack[] = [];
  for (const playlist of playlists) {
    try {
      const page = await getJson<{ data?: RawTrack[] }>(`${API}/playlist/${playlist.id}/tracks?limit=100`);
      tracks.push(...(page.data ?? []));
    } catch {
      // Try the next playlist.
    }
  }
  const clean = cleanTracks(tracks);
  if (clean.length < 4) throw new Error('Não achei músicas suficientes para esse gênero e década. Tente outra combinação.');
  return clean;
}
