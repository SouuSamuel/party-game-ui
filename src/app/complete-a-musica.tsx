import { useSyncedChoice } from '../online/match/OnlineMatchContext';
import { router } from 'expo-router';
import { AppHeader, AppText, Card, GameScreen, OptionButton } from '../components/ui';
import { EmojiGuessScreen } from '../components/EmojiGuessGame';
import { SoundGameScreen } from '../components/SoundGame';
import { songEmojiModule } from '../games/music/state';
import { getGameArt } from '../games/art';

type MusicMode = 'emoji' | 'som';

export default function SongScreen() {
  const [mode, setMode] = useSyncedChoice<MusicMode>('musica-modo');
  const back = () => setMode(undefined);

  if (mode === 'emoji') {
    return (
      <EmojiGuessScreen
        name="Complete a Música"
        eyebrow="Música em emojis"
        icon="musical-notes-outline"
        art={getGameArt('complete-a-musica')}
        module={songEmojiModule}
        target="a música"
        onBack={back}
        rulesText="Os emojis contam uma música e o gênero vem de dica. Na sua vez, diga o nome da música. Sem dica vale 3, com dicas vale menos. Se errar, os outros podem roubar."
      />
    );
  }
  if (mode === 'som') return <SoundGameScreen onBack={back} />;

  return (
    <GameScreen>
      <AppHeader eyebrow="Escolha o modo" title="Complete a Música" art={getGameArt('complete-a-musica')} onBack={() => router.back()} />
      <Card>
        <OptionButton label="Música em emojis" description="Os emojis contam a música, com o gênero de dica. Funciona sem internet." icon="happy-outline" onPress={() => setMode('emoji')} />
        <OptionButton label="Adivinhe pelo som" description="Escolha gênero e época. O celular toca 5 segundos e você escolhe o nome entre 4 opções. Precisa de internet." icon="headset-outline" onPress={() => setMode('som')} />
      </Card>
      <AppText variant="caption" align="center">
        Dá para jogar solo, em duplas ou em trios nos dois modos.
      </AppText>
    </GameScreen>
  );
}
