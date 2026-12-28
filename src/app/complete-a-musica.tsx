import { useSyncedChoice } from '../online/match/OnlineMatchContext';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { AppHeader, AppText, Card, GameScreen, OptionButton } from '../components/ui';
import { EmojiGuessScreen } from '../components/EmojiGuessGame';
import { SoundGameScreen } from '../components/SoundGame';
import { songEmojiModule, songItems } from '../games/music/state';
import { getGameArt } from '../games/art';
import { spacing } from '../styles/theme';

/** The route keeps its old id (complete-a-musica) so saved settings and online rooms keep working. */
type MusicMode = 'emoji' | 'som' | 'playlist';

export default function SongScreen() {
  const [mode, setMode] = useSyncedChoice<MusicMode>('musica-modo');
  const back = () => setMode(undefined);

  if (mode === 'emoji') {
    return (
      <EmojiGuessScreen gameId="complete-a-musica"
        name="Adivinhe a Música"
        eyebrow="Música em emojis"
        icon="musical-notes-outline"
        art={getGameArt('complete-a-musica')}
        topics={songItems.map(item => item.opening ?? '')}
        module={songEmojiModule}
        target="a música"
        onBack={back}
        rulesText="Os emojis contam uma música e o gênero vem de dica. Na sua vez, adivinhe o nome da música. Sem dica vale 3, com dicas vale menos. Se errar, os outros podem roubar."
      />
    );
  }
  if (mode === 'som') return <SoundGameScreen source="genre" onBack={back} />;
  if (mode === 'playlist') return <SoundGameScreen source="playlist" onBack={back} />;

  return (
    <GameScreen>
      <AppHeader eyebrow="Escolha as músicas" title="Adivinhe a Música" art={getGameArt('complete-a-musica')} onBack={() => router.back()} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Músicas do app</AppText>
        <OptionButton label="Música em emojis" description="Os emojis contam a música, com o gênero de dica. Funciona sem internet." icon="happy-outline" onPress={() => setMode('emoji')} />
        <OptionButton label="Pelo som, por gênero" description="Escolha gênero e época. O celular toca 5 segundos e você escolhe o nome entre 4 opções. Precisa de internet." icon="headset-outline" onPress={() => setMode('som')} />
      </Card>
      <Card style={styles.section}>
        <AppText variant="subtitle">Sua playlist</AppText>
        <OptionButton label="Playlist do Deezer" description="Cole o link de uma playlist pública do Deezer e jogue com as músicas de vocês. Precisa de internet." icon="list-outline" onPress={() => setMode('playlist')} />
      </Card>
      <AppText variant="caption" align="center">
        Dá para jogar solo, em duplas ou em trios em todos os modos.
      </AppText>
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm }
});
