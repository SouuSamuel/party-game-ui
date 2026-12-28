import { bestHighlight, streakAchievements } from '../games/engine/matchHighlights';
import { NeutralSkipButton } from './NeutralSkipButton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SkeletonRows } from './motion';
import { Audio } from 'expo-av';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, OptionButton, TextField } from './ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard } from './game';
import { freshPreview, loadPlaylistFromLink, loadPlaylistSource, loadSoundTracks, soundDecades, soundGenres, type LoadedPlaylist, type SoundDecadeId, type SoundGenreId, type SoundTrack } from '../games/music/deezer';
import type { RecentPlaylist } from '../games/music/recent';
import { useRecentPlaylists } from '../hooks/useRecentPlaylists';
import { listenPoints, MAX_LISTENS, SNIPPET_MS, SOUND_MIN_PLAYERS, soundModule, soundRanking, soundTurn, type SoundAction, type SoundState } from '../games/music/sound';
import { teamName } from '../games/engine/teams';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useOnlineSeat } from '../online/match/OnlineMatchContext';
import { isInUnit } from '../games/engine/types';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { spacing } from '../styles/theme';
import { playSoundEffect, setEffectsSuspended } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Adivinhe a Música';

/** Where the songs come from: the app's picks by genre and era, or the group's own playlist. */
export type SoundSource = 'genre' | 'playlist';
const EYEBROW: Record<SoundSource, string> = { genre: 'Músicas do app', playlist: 'Sua playlist' };
type LoadedSound = Awaited<ReturnType<typeof Audio.Sound.createAsync>>['sound'];

/** Plays a few seconds of a preview URL; stops and frees the sound when done or on unmount. */
function useSnippet() {
  const sound = useRef<LoadedSound | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string>();

  const stop = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const current = sound.current;
    sound.current = null;
    setPlaying(false);
    setEffectsSuspended(false);
    if (current) {
      try {
        await current.stopAsync();
      } catch {
        // Already stopped.
      }
      await current.unloadAsync().catch(() => undefined);
    }
  }, []);

  // Deezer preview links expire after a few minutes, so a long game asks for a fresh one.
  const fresh = useRef(new Map<string, string>());

  const play = useCallback(
    async (track: SoundTrack, startMs: number) => {
      await stop();
      setError(undefined);
      setPlaying(true);
      setEffectsSuspended(true);
      const start = async (uri: string) => {
        const created = await Audio.Sound.createAsync({ uri }, { shouldPlay: true, positionMillis: startMs, volume: 1 });
        sound.current = created.sound;
        timer.current = setTimeout(() => void stop(), SNIPPET_MS);
      };
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false, shouldDuckAndroid: true });
        try {
          await start(fresh.current.get(track.id) ?? track.preview);
        } catch (first) {
          const uri = await freshPreview(track.id);
          if (!uri) throw first;
          fresh.current.set(track.id, uri);
          await start(uri);
        }
        return true;
      } catch {
        setPlaying(false);
        setEffectsSuspended(false);
        setError('Não consegui tocar o trecho. Confira a internet e toque de novo.');
        return false;
      }
    },
    [stop]
  );

  useEffect(() => () => void stop(), [stop]);
  return { play, stop, playing, error };
}

export function SoundGameScreen({ onBack, source }: { onBack: () => void; source: SoundSource }) {
  const players = useGamePlayers();
  const match = useLocalMatch(soundModule, players, 'complete-a-musica');
  const { state } = match;

  if (players.length < SOUND_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={SOUND_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} source={source} onBack={onBack} onStart={match.start} />;

  const header = <AppHeader eyebrow={`${EYEBROW[source]} · ${state.config.label}`} title={NAME} art={getGameArt('complete-a-musica')} onBack={onBack} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={soundRanking(state)} highlights={bestHighlight('Maior sequência de acertos', streakAchievements(state.ledger, state.players, state.rounds.length, 's'), 'acertos')} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.index + 1} total={state.rounds.length} label={`Vez de ${soundTurn(state)}`} />
      <Round key={state.rounds[state.index].track.id} state={state} dispatch={match.dispatch} />
    </GameScreen>
  );
}

function Round({ state, dispatch }: { state: SoundState; dispatch: (action: SoundAction) => void }) {
  const snippet = useSnippet();
  const round = state.rounds[state.index];
  const player = soundTurn(state);
  const answered = state.phase === 'answer';
  const seat = useOnlineSeat();
  const heardListens = useRef(state.listens);

  // Online: when the player of the turn plays the snippet, the other phones play it too.
  useEffect(() => {
    if (seat && !isInUnit(player, seat.myName) && state.listens > heardListens.current) void snippet.play(round.track, round.startMs);
    heardListens.current = state.listens;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.listens]);

  useEffect(() => {
    if (!answered) return;
    void snippet.stop();
    void (state.gained > 0 ? hapticSuccess() : Promise.resolve());
    void playSoundEffect(state.gained > 0 ? 'correct' : 'wrong');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);

  const listen = async () => {
    void hapticTap();
    const ok = await snippet.play(round.track, round.startMs);
    if (ok) dispatch({ type: 'PLAYED', id: round.track.id });
  };

  if (answered) {
    const isLast = state.index + 1 >= state.rounds.length;
    return (
      <>
        <HighlightCard label={state.gained > 0 ? `${player} acertou: +${state.gained}` : `${player} errou`} value={round.track.title} tone={state.gained > 0 ? 'success' : 'danger'}>
          <AppText align="center">{round.track.artist}</AppText>
          {state.gained === 0 && state.chosen ? <AppText variant="caption" align="center">{`Resposta dada: ${state.chosen}`}</AppText> : null}
        </HighlightCard>
        <AppButton label="Ouvir de novo" icon="play-outline" variant="secondary" onPress={() => void snippet.play(round.track, round.startMs)} />
        <AppButton
          label="Ouvir completa no Deezer"
          icon="open-outline"
          variant="ghost"
          onPress={() => void Linking.openURL(`https://www.deezer.com/track/${encodeURIComponent(round.track.id)}`).catch(() => undefined)}
        />
        <Scoreboard rows={soundRanking(state)} gained={state.gained > 0 ? { [player]: state.gained } : {}} />
        <AppButton
          label={isLast ? 'Ver resultado final' : 'Próxima música'}
          icon="arrow-forward-outline"
          onPress={() => {
            void snippet.stop();
            dispatch({ type: 'NEXT' });
          }}
        />
      </>
    );
  }

  const canListen = state.listens < MAX_LISTENS && !snippet.playing;
  return (
    <>
      <Card style={styles.player}>
        <AppText style={styles.note} align="center">
          {snippet.playing ? '🎶' : '🎵'}
        </AppText>
        <AppText variant="subtitle" align="center">
          {snippet.playing ? 'Tocando...' : state.listens === 0 ? 'Toque para ouvir 5 segundos' : `Ouviu ${state.listens} de ${MAX_LISTENS} vezes`}
        </AppText>
        {state.listens > 0 ? <AppText variant="caption" align="center">{`Acertando agora vale +${listenPoints(state.listens)}`}</AppText> : null}
        {snippet.error ? (
          <AppText variant="caption" tone="danger" align="center">
            {snippet.error}
          </AppText>
        ) : null}
        <AppText variant="caption" align="center">
          Trechos fornecidos pelo Deezer
        </AppText>
        <AppButton
          label={state.listens === 0 ? 'Tocar trecho' : state.listens < MAX_LISTENS ? `Ouvir de novo (passa a valer ${listenPoints(state.listens + 1)})` : 'Sem mais repetições'}
          icon={snippet.playing ? 'pause-outline' : 'play-outline'}
          disabled={!canListen}
          onPress={() => void listen()}
        />
      </Card>
      <NeutralSkipButton label="Pular música" available={Boolean(state.reserve?.length)} disabled={snippet.playing} onPress={() => { void snippet.stop(); dispatch({ type: 'SKIP_CONTENT', id: round.track.id }); }} />
      {state.listens > 0 ? (
        <Card style={styles.section}>
          <AppText variant="subtitle">{`${player}, qual é a música?`}</AppText>
          {round.options.map((option) => (
            <OptionButton key={option} label={option} onPress={() => dispatch({ type: 'CHOOSE', option })} />
          ))}
        </Card>
      ) : (
        <AppText variant="caption" align="center" tone="muted">
          As opções aparecem depois de ouvir.
        </AppText>
      )}
    </>
  );
}

type StartConfig = Parameters<typeof soundModule.createInitialState>[0];

function Config({ players, source, onBack, onStart }: { players: readonly string[]; source: SoundSource; onBack: () => void; onStart: (config: StartConfig, units?: string[]) => void }) {
  const [turnsEach, setTurns] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const pairs = usePairs(players, 'solo', { trios: true });
  const units = pairs.activeTeams?.length ?? players.length;

  // Genre mode.
  const [genre, setGenre] = useState<SoundGenreId>('sertanejo');
  const [decade, setDecade] = useState<SoundDecadeId>('todas');

  // Playlist mode.
  const [link, setLink] = useState('');
  const [playlist, setPlaylist] = useState<LoadedPlaylist>();
  const { recent, remember } = useRecentPlaylists();

  const run = async (task: () => Promise<void>) => {
    setLoading(true);
    setError(undefined);
    try {
      await task();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Não consegui buscar as músicas.');
    } finally {
      setLoading(false);
    }
  };

  const startGenre = () =>
    run(async () => {
      const tracks = await loadSoundTracks(genre, decade);
      const genreName = soundGenres.find((item) => item.id === genre)?.name ?? '';
      const decadeName = decade === 'todas' ? '' : ` · ${soundDecades.find((item) => item.id === decade)?.name ?? ''}`;
      onStart({ turnsEach, tracks, label: `${genreName}${decadeName}` }, pairs.activeTeams?.map(teamName));
    });

  const loaded = (result: LoadedPlaylist) => {
    setPlaylist(result);
    remember({ kind: result.source.kind, id: result.source.id, title: result.title, playable: result.tracks.length });
  };
  const loadLink = () =>
    run(async () => {
      setPlaylist(undefined);
      loaded(await loadPlaylistFromLink(link));
    });
  const loadRecent = (item: RecentPlaylist) =>
    run(async () => {
      setPlaylist(undefined);
      setLink('');
      loaded(await loadPlaylistSource({ kind: item.kind, id: item.id }));
    });
  const startPlaylist = () => {
    if (playlist) onStart({ turnsEach, tracks: playlist.tracks, label: playlist.title }, pairs.activeTeams?.map(teamName));
  };

  const wanted = units * turnsEach;
  const shared = (
    <>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        canTrio={pairs.canTrio}
        hint="A vez passa de grupo em grupo. O grupo da vez combina a resposta."
      />
      <ChoiceChips label="Músicas para cada um" options={[2, 3, 5] as const} value={turnsEach as 2 | 3 | 5} onChange={setTurns} />
    </>
  );
  const errorText = error ? (
    <AppText tone="danger" align="center">
      {error}
    </AppText>
  ) : null;

  if (source === 'playlist') {
    const otherRecent = recent.filter((item) => !(playlist && item.kind === playlist.source.kind && item.id === playlist.source.id));
    return (
      <GameScreen keyboard>
        <AppHeader eyebrow={EYEBROW.playlist} title={NAME} art={getGameArt('complete-a-musica')} onBack={onBack} />
        <AppText align="center">Cole o link de uma playlist pública do Deezer. O celular toca 5 segundos de cada música e quem está na vez escolhe o nome entre 4 opções. Precisa de internet.</AppText>
        <Card style={styles.section}>
          <AppText variant="subtitle">Link da playlist</AppText>
          <TextField
            value={link}
            onChangeText={setLink}
            placeholder="deezer.com/playlist/..."
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={() => void loadLink()}
          />
          <AppText variant="caption" tone="muted">
            No Deezer: abra a playlist, toque em Compartilhar e depois em Copiar link. Também vale link de álbum.
          </AppText>
          {errorText}
          <AppButton label={loading ? 'Buscando...' : 'Buscar playlist'} icon="search-outline" variant={playlist ? 'secondary' : 'primary'} disabled={loading || !link.trim()} onPress={() => void loadLink()} />
        </Card>
        {playlist ? (
          <HighlightCard label="Playlist pronta" value={playlist.title} tone="success">
            <AppText align="center">
              {playlist.tracks.length === playlist.total
                ? `${playlist.tracks.length} músicas`
                : `${playlist.tracks.length} de ${playlist.total} músicas têm trecho para tocar`}
            </AppText>
            {playlist.tracks.length < wanted ? (
              <AppText variant="caption" align="center">{`Dá para ${playlist.tracks.length} rodadas, então alguns vão jogar menos vezes.`}</AppText>
            ) : null}
          </HighlightCard>
        ) : null}
        {otherRecent.length ? (
          <Card style={styles.section}>
            <AppText variant="subtitle">Tocadas recentemente</AppText>
            {otherRecent.map((item) => (
              <OptionButton
                key={`${item.kind}-${item.id}`}
                label={item.title}
                description={`${item.playable} músicas${item.kind === 'album' ? ' · álbum' : ''}`}
                icon="time-outline"
                disabled={loading}
                onPress={() => void loadRecent(item)}
              />
            ))}
          </Card>
        ) : null}
        {shared}
        <AppButton label="Começar partida" icon="musical-notes-outline" disabled={loading || !playlist} onPress={startPlaylist} />
      </GameScreen>
    );
  }

  return (
    <GameScreen>
      <AppHeader eyebrow={EYEBROW.genre} title={NAME} art={getGameArt('complete-a-musica')} onBack={onBack} />
      <AppText align="center">O celular toca 5 segundos de uma música e quem está na vez escolhe o nome entre 4 opções. Precisa de internet.</AppText>
      <Card style={styles.section}>
        <AppText variant="subtitle">Gênero</AppText>
        <View style={styles.chips}>
          {soundGenres.map((item) => (
            <Chip key={item.id} label={item.name} selected={item.id === genre} onPress={() => setGenre(item.id)} />
          ))}
        </View>
      </Card>
      <Card style={styles.section}>
        <AppText variant="subtitle">Época</AppText>
        <View style={styles.chips}>
          {soundDecades.map((item) => (
            <Chip key={item.id} label={item.name} selected={item.id === decade} onPress={() => setDecade(item.id)} />
          ))}
        </View>
      </Card>
      {shared}
      {errorText}
      {loading ? (
        <Card>
          <SkeletonRows rows={3} label="Buscando músicas" />
        </Card>
      ) : null}
      <AppButton label={loading ? 'Buscando músicas...' : 'Buscar músicas e começar'} icon="musical-notes-outline" disabled={loading} onPress={() => void startGenre()} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  player: { gap: spacing.sm, alignItems: 'stretch', paddingVertical: spacing.lg },
  note: { fontSize: 56, lineHeight: 72 }
});
