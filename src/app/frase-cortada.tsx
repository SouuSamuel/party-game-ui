import { SimilarGames } from '../components/SimilarGames';
import { usePlayedGame } from '../hooks/useDiscovery';
import { NotEnoughPlayers } from '../components/game';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppButton, AppText, Card, Chip, EmptyState, GameScreen, HighlightCard, OptionButton, ScorePill, TimerBadge } from '../components/ui';
import { phraseCutBank } from '../data/wordBank';
import { parsePlayersParam } from '../games/players';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { countdownTick } from '../utils/soundCues';
import { createPhraseCutDeck } from '../utils/gameUtils';

type PhraseWord = { category: string; word: string };
const drawPhraseCutWord = createPhraseCutDeck(phraseCutBank) as () => PhraseWord;

export default function FraseCortadaGame() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);

  const [guesser, setGuesser] = useState('');
  const [timeLimit, setTimeLimit] = useState(60);
  const [gameStarted, setGameStarted] = useState(false);
  const [error, setError] = useState('');

  const [timeLeft, setTimeLeft] = useState(60);
  const [currentWord, setCurrentWord] = useState<PhraseWord>(() => drawPhraseCutWord());
  const [score, setScore] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [correctWords, setCorrectWords] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  usePlayedGame('frase', gameStarted);
  const wordPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!gameStarted || finished) return;

    if (timeLeft <= 0) {
      void playSoundEffect('timeUp');
      setFinished(true);
      return;
    }

    const tick = countdownTick(timeLeft);
    if (tick) void playSoundEffect(tick);

    const timer = setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [gameStarted, timeLeft, finished]);

  useEffect(() => {
    wordPulse.setValue(0.92);
    Animated.spring(wordPulse, {
      toValue: 1,
      friction: 7,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [currentWord.word, wordPulse]);

  function startGame() {
    if (!guesser) {
      setError('Escolha quem vai adivinhar antes de começar.');
      return;
    }

    setError('');
    setTimeLeft(timeLimit);
    setGameStarted(true);
    void playSoundEffect('start');
  }

  function handleSkip() {
    setSkipped((prev) => prev + 1);
    setCurrentWord(drawPhraseCutWord());
  }

  function handleCorrect() {
    setScore((prev) => prev + 1);
    setCorrectWords((prev) => [...prev, currentWord.word]);
    setCurrentWord(drawPhraseCutWord());
    void playSoundEffect('correct');
  }

  const speakers = players.filter(p => p !== guesser);
  const starter = speakers[(score + skipped) % speakers.length];

  if (players.length < 3) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName="Frase Cortada" gameId="frase" minPlayers={3} />
      </GameScreen>
    );
  }

  if (finished) {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Fim da rodada
        </AppText>
        <AppText variant="title" align="center">
          Tempo esgotado
        </AppText>
        <HighlightCard label="Acertos" value={String(score)} tone="success" />
        <Card style={styles.list}>
          {correctWords.length === 0 ? (
            <AppText align="center">Nenhuma palavra acertada ainda.</AppText>
          ) : (
            correctWords.map((word, index) => (
              <AppText key={index} variant="subtitle" align="center">
                {word}
              </AppText>
            ))
          )}
        </Card>
        <AppButton label="Trocar adivinhador" onPress={() => {
          setGuesser(players[(players.indexOf(guesser) + 1) % players.length]);
          setGameStarted(false);
          setFinished(false);
          setScore(0);
          setSkipped(0);
          setCorrectWords([]);
          setCurrentWord(drawPhraseCutWord());
          setTimeLeft(timeLimit);
        }} />
        <SimilarGames />
        <AppButton label="Voltar ao início" icon="home-outline" onPress={() => router.replace('/')} />
      </GameScreen>
    );
  }

  if (!gameStarted) {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Frase Cortada
        </AppText>
        <AppText variant="title" align="center">
          Quem vai adivinhar?
        </AppText>
        <AppText align="center">Quem adivinha fica de costas. Os outros dão a pista em roda, uma palavra por pessoa, sem falar a resposta.</AppText>

        <View style={styles.list}>
          {players.map((player) => (
            <OptionButton
              key={player}
              label={player}
              icon="person-outline"
              selected={guesser === player}
              onPress={() => {
                setGuesser(player);
                setError('');
              }}
            />
          ))}
        </View>

        <AppText align="center">Exemplo para “pipoca” • uma pessoa diz “Estoura”, a próxima diz “na”, a outra diz “panela”.</AppText>
        <AppText variant="subtitle">Tempo</AppText>
        <View style={styles.row}>
          {[60, 120, 180].map((time) => (
            <Chip key={time} label={`${time / 60} min`} icon="timer-outline" selected={timeLimit === time} onPress={() => setTimeLimit(time)} />
          ))}
        </View>

        {error ? (
          <AppText tone="danger" align="center">
            {error}
          </AppText>
        ) : null}
        <AppButton label="Começar partida" icon="play-outline" onPress={startGame} />
      </GameScreen>
    );
  }

  return (
    <GameScreen center>
      <View style={styles.center}>
        <TimerBadge seconds={timeLeft} urgent={timeLeft <= 10} />
      </View>
      <AppText variant="caption" align="center">
        Adivinhador
      </AppText>
      <AppText variant="subtitle" align="center">
        {guesser}
      </AppText>

      <Animated.View style={{ opacity: wordPulse, transform: [{ scale: wordPulse }] }}>
        <HighlightCard label={currentWord.category} value={currentWord.word} />
      </Animated.View>

      <AppText align="center">{starter} começa. Uma palavra por pessoa, em roda. Travou? Passe a vez.</AppText>

      <AppButton label="Acertou" icon="checkmark-circle-outline" onPress={handleCorrect} />
      <AppButton label="Pular palavra" icon="play-skip-forward-outline" variant="secondary" onPress={handleSkip} />

      <View style={[styles.row, styles.center]}>
        <ScorePill label="Acertos" value={score} />
        <ScorePill label="Pulos" value={skipped} />
      </View>
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  center: { alignItems: 'center', justifyContent: 'center' }
});
