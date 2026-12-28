import { SimilarGames } from '../components/SimilarGames';
import { usePlayedGame } from '../hooks/useDiscovery';
import { NotEnoughPlayers } from '../components/game';
import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText, EmptyState, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { contactWords } from '../data/wordBank';
import { parsePlayersParam } from '../games/players';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { createDeck } from '../utils/gameUtils';

const drawContactWord = createDeck(contactWords);

type Phase = 'selectMaster' | 'secretWord' | 'control';

function maskWord(word: string, revealedCount: number) {
  return Array.from(word)
    .map((letter, index) => (index < revealedCount || !/\p{L}/u.test(letter) ? letter.toUpperCase() : '_'))
    .join(' ');
}

export default function ContatoGame() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);

  const [phase, setPhase] = useState<Phase>('selectMaster');
  const [master, setMaster] = useState('');
  const [secretWord, setSecretWord] = useState(() => drawContactWord() as string);
  const [revealedLetters, setRevealedLetters] = useState(0);

  usePlayedGame('contato', phase === 'control' || (phase === 'secretWord' && revealedLetters > 0));
  const wordComplete = revealedLetters >= secretWord.length;
  const hiddenWord = maskWord(secretWord, revealedLetters);

  function chooseMaster(player: string) {
    setMaster(player);
    setPhase('secretWord');
  }

  function revealNextLetter() {
    setRevealedLetters((current) => Math.min(current + 1, secretWord.length));
  }

  function showAnswer() {
    setRevealedLetters(secretWord.length);
    void playSoundEffect('reveal');
  }

  function newWord() {
    setSecretWord(drawContactWord() as string);
    setRevealedLetters(0);
    setPhase('secretWord');
    void playSoundEffect('start');
  }

  if (players.length < 3) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName="Contato" gameId="contato" minPlayers={3} />
      </GameScreen>
    );
  }

  if (phase === 'selectMaster') {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Contato
        </AppText>
        <AppText variant="title" align="center">
          Quem será o mestre?
        </AppText>
        <AppText align="center">O mestre vê a palavra e controla as letras reveladas.</AppText>
        <View style={styles.list}>
          {players.map((player) => (
            <OptionButton key={player} label={player} icon="person-outline" onPress={() => chooseMaster(player)} />
          ))}
        </View>
      </GameScreen>
    );
  }

  if (phase === 'secretWord') {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Palavra secreta
        </AppText>
        <AppText variant="title" align="center">
          Passe o celular para {master}
        </AppText>
        <AppText align="center">A palavra deve ser vista apenas pelo mestre.</AppText>
        <HighlightCard label="Resposta" value={secretWord} />
        <AppButton label="Trocar palavra" icon="refresh-outline" variant="secondary" onPress={newWord} />
        <AppButton
          label="Esconder e começar"
          icon="eye-off-outline"
          onPress={() => {
            setPhase('control');
            void playSoundEffect('start');
          }}
        />
      </GameScreen>
    );
  }

  return (
    <GameScreen center>
      <AppText variant="eyebrow" align="center">
        Mestre: {master}
      </AppText>
      <AppText variant="title" align="center">
        Controle da palavra
      </AppText>
      <HighlightCard label={wordComplete ? 'Palavra completa' : 'Palavra escondida'} value={hiddenWord} tone={wordComplete ? 'success' : 'default'} />
      <AppText align="center">
        {wordComplete ? 'A palavra completa foi revelada.' : 'Revele uma letra por vez enquanto o grupo tenta descobrir.'}
      </AppText>
      <View style={styles.list}>
        <AppButton label="Revelar próxima letra" icon="text-outline" onPress={revealNextLetter} disabled={wordComplete} />
        <AppButton label="Mostrar resposta" icon="eye-outline" variant="secondary" onPress={showAnswer} />
        <AppButton label="Nova palavra" icon="refresh-outline" variant="secondary" onPress={newWord} />
      </View>
      {wordComplete ? <SimilarGames /> : null}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm }
});
