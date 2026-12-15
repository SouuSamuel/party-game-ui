/**
 * Song previews for "Adivinhe a Música" (sound modes), from Deezer's public API:
 * no account, no key. Two sources: the app's own picks (we search public playlists for
 * "<genre> <decade>", prefer Deezer's editorial playlists) or a public playlist/album link
 * the group pastes. Only tracks with a 30-second preview are kept.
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

/** Preview links expire after a few minutes; this asks Deezer for a fresh one. */
export async function freshPreview(trackId: string): Promise<string | undefined> {
  try {
    const track = await getJson<RawTrack>(`${API}/track/${encodeURIComponent(trackId)}`);
    return track.preview || undefined;
  } catch {
    return undefined;
  }
}

/* ---------- The group's own playlist ---------- */

export type DeezerSourceKind = 'playlist' | 'album';
export type DeezerSource = { kind: DeezerSourceKind; id: string };
export type LinkProblem = 'empty' | 'spotify' | 'youtube' | 'apple' | 'short' | 'unknown';
export type ParsedLink = { source: DeezerSource } | { shortUrl: string } | { problem: LinkProblem };

/** Max tracks read from one playlist (keeps loading fast on big playlists). */
export const MAX_PLAYLIST_TRACKS = 500;
/** Fewer playable tracks than this and the 4 options can't be built. */
export const MIN_PLAYABLE = 4;

const SHORT_HOSTS = /^(?:link\.deezer\.com|deezer\.page\.link|dzr\.page\.link)$/i;

/** Finds the first link in pasted text ("Ouça no Deezer: https://..."). */
function firstUrl(text: string) {
  const match = text.match(/https?:\/\/[^\s<>"']+/i) ?? text.match(/(?:www\.)?(?:deezer\.com|link\.deezer\.com|deezer\.page\.link)\/[^\s<>"']+/i);
  return match?.[0];
}

/** Reads a Deezer playlist/album id from a URL (any language prefix, any query string). */
export function sourceFromUrl(url: string): DeezerSource | undefined {
  const match = url.match(/deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(playlist|album)\/(\d+)/i);
  return match ? { kind: match[1].toLowerCase() as DeezerSourceKind, id: match[2] } : undefined;
}

/** Understands what the group pasted, without touching the network. */
export function parseDeezerLink(input: string): ParsedLink {
  const text = input.trim();
  if (!text) return { problem: 'empty' };
  if (/^\d{4,}$/.test(text)) return { source: { kind: 'playlist', id: text } };
  if (/spotify\.(?:com|link)/i.test(text)) return { problem: 'spotify' };
  if (/youtu\.?be/i.test(text)) return { problem: 'youtube' };
  if (/music\.apple\.com/i.test(text)) return { problem: 'apple' };
  const url = firstUrl(text);
  if (!url) return { problem: 'unknown' };
  const source = sourceFromUrl(url);
  if (source) return { source };
  const host = url.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
  if (SHORT_HOSTS.test(host)) return { shortUrl: url.startsWith('http') ? url : `https://${url}` };
  return { problem: 'unknown' };
}

export function linkProblemMessage(problem: LinkProblem) {
  switch (problem) {
    case 'empty':
      return 'Cole o link de uma playlist do Deezer.';
    case 'spotify':
      return 'Links do Spotify ainda não funcionam: o Spotify não libera trechos das músicas. Use uma playlist do Deezer (dá para importar sua playlist do Spotify para o Deezer).';
    case 'youtube':
      return 'Links do YouTube não funcionam: o YouTube não libera trechos das músicas para outros apps. Use uma playlist do Deezer.';
    case 'apple':
      return 'Links do Apple Music não funcionam. Use uma playlist do Deezer.';
    case 'short':
      return 'Não consegui abrir esse link curto. No Deezer, toque em Compartilhar e Copiar link, ou abra a playlist no navegador e copie o endereço.';
    default:
      return 'Esse link não parece ser de uma playlist do Deezer. No Deezer, abra a playlist, toque em Compartilhar e Copiar link.';
  }
}

/**
 * Short share links (link.deezer.com/s/..., deezer.page.link/...) redirect to the real page.
 * We follow the redirect and, if the final address doesn't say, look for the id in the page.
 */
async function resolveShortLink(url: string): Promise<DeezerSource> {
  try {
    const response = await fetch(url);
    const fromUrl = sourceFromUrl(response.url ?? '');
    if (fromUrl) return fromUrl;
    const body = await response.text();
    const fromBody = sourceFromUrl(body.replace(/\\\//g, '/'));
    if (fromBody) return fromBody;
  } catch {
    // Fall through to the friendly message.
  }
  throw new Error(linkProblemMessage('short'));
}

export type LoadedPlaylist = {
  source: DeezerSource;
  title: string;
  /** Tracks in the playlist (before removing those without preview). */
  total: number;
  tracks: SoundTrack[];
};

type RawPlaylistInfo = { id: number; title?: string; nb_tracks?: number; public?: boolean };

/** Loads a public Deezer playlist or album from a pasted link. Throws with a friendly message. */
export async function loadPlaylistFromLink(input: string): Promise<LoadedPlaylist> {
  const parsed = parseDeezerLink(input);
  if ('problem' in parsed) throw new Error(linkProblemMessage(parsed.problem));
  const source = 'source' in parsed ? parsed.source : await resolveShortLink(parsed.shortUrl);
  return loadPlaylistSource(source);
}

export async function loadPlaylistSource(source: DeezerSource): Promise<LoadedPlaylist> {
  let info: RawPlaylistInfo;
  try {
    info = await getJson<RawPlaylistInfo>(`${API}/${source.kind}/${source.id}`);
  } catch (problem) {
    const offline = problem instanceof TypeError;
    throw new Error(
      offline
        ? 'Não consegui falar com o Deezer. Confira a internet e tente de novo.'
        : source.kind === 'playlist'
          ? 'Não achei essa playlist. Ela precisa ser pública: no Deezer, abra a playlist e deixe ela como pública.'
          : 'Não achei esse álbum no Deezer.'
    );
  }
  const raw: RawTrack[] = [];
  const pageSize = 100;
  try {
    for (let index = 0; index < MAX_PLAYLIST_TRACKS; index += pageSize) {
      const page = await getJson<{ data?: RawTrack[]; next?: string }>(`${API}/${source.kind}/${source.id}/tracks?limit=${pageSize}&index=${index}`);
      raw.push(...(page.data ?? []));
      if (!page.next || !page.data?.length) break;
    }
  } catch {
    if (!raw.length) throw new Error('Não consegui ler as músicas dessa playlist. Confira a internet e tente de novo.');
  }
  const tracks = cleanTracks(raw);
  const title = info.title?.trim() || (source.kind === 'album' ? 'Álbum do Deezer' : 'Playlist do Deezer');
  if (!raw.length) throw new Error('Essa playlist está vazia.');
  if (tracks.length < MIN_PLAYABLE) {
    throw new Error(
      tracks.length === 0
        ? 'Nenhuma música dessa playlist tem trecho liberado pelo Deezer. Tente outra playlist.'
        : `Só ${tracks.length} ${tracks.length === 1 ? 'música dessa playlist tem' : 'músicas dessa playlist têm'} trecho liberado pelo Deezer. Precisa de pelo menos ${MIN_PLAYABLE}. Tente uma playlist maior.`
    );
  }
  return { source, title, total: info.nb_tracks ?? raw.length, tracks };
}
