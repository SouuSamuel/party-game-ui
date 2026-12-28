import { SimilarGames } from '../components/SimilarGames';
import { usePlayedGame } from '../hooks/useDiscovery';
import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText, Card, Chip, EmptyState, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { parsePlayersParam } from '../games/players';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { shuffleArray } from '../utils/gameUtils';

type Pair = [string, string];
type PairMode = 'auto' | 'manual';
type Phase = 'config' | 'reveal' | 'guess' | 'result' | 'summary';
type PairResult = {
  pairIndex: number;
  owner: string;
  guesser: string;
  note: number;
  guess: number;
  correct: boolean;
};
type RoundResult = {
  round: number;
  pairs: PairResult[];
};

function createEmptyPairs(playersCount: number): (string | null)[][] {
  return Array.from({ length: Math.floor(playersCount / 2) }, () => [null, null]);
}

function createAutoPairs(players: string[]): Pair[] {
  const shuffledPlayers = shuffleArray(players);
  const pairs: Pair[] = [];

  for (let index = 0; index < shuffledPlayers.length; index += 2) {
    pairs.push([shuffledPlayers[index], shuffledPlayers[index + 1]]);
  }

  return pairs;
}

function createRoundNotes(pairCount: number) {
  const notes = shuffleArray(Array.from({ length: 11 }, (_, index) => index));
  return notes.slice(0, pairCount);
}

function getRoles(pair: Pair, roundIndex: number) {
  return {
    owner: pair[roundIndex % 2],
    guesser: pair[(roundIndex + 1) % 2],
  };
}

export default function AdivinheNotaGame() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);

  const [pairMode, setPairMode] = useState<PairMode>('auto');
  const [roundsCount, setRoundsCount] = useState(3);
  const [manualPairs, setManualPairs] = useState<(string | null)[][]>(() => createEmptyPairs(players.length));
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [phase, setPhase] = useState<Phase>('config');
  const [currentRound, setCurrentRound] = useState(0);
  const [roundNotes, setRoundNotes] = useState<number[]>([]);
  const [revealedNotes, setRevealedNotes] = useState<Record<number, boolean>>({});
  const [guesses, setGuesses] = useState<Record<number, number>>({});
  const [results, setResults] = useState<RoundResult[]>([]);
  const [error, setError] = useState('');

  const selectedPlayers = manualPairs.flat().filter(Boolean) as string[];
  const allGuessesDone = pairs.length > 0 && pairs.every((_, pairIndex) => guesses[pairIndex] !== undefined);
  const currentRoundResult = results.find((result) => result.round === currentRound + 1);

  function updateManualPair(pairIndex: number, slotIndex: number, player: string) {
    setManualPairs((current) =>
      current.map((pair, index) => {
        if (index !== pairIndex) return pair;

        const nextPair = [...pair];
        nextPair[slotIndex] = player;
        return nextPair;
      })
    );
  }

  function clearManualSlot(pairIndex: number, slotIndex: number) {
    setManualPairs((current) =>
      current.map((pair, index) => {
        if (index !== pairIndex) return pair;

        const nextPair = [...pair];
        nextPair[slotIndex] = null;
        return nextPair;
      })
    );
  }

  usePlayedGame('nota', phase !== 'config');
  function startGame() {
    if (players.length < 4 || players.length % 2 !== 0) {
      setError('Adivinhe a Nota precisa de pelo menos 4 jogadores e número par de participantes.');
      return;
    }

    const pairCount = players.length / 2;

    if (pairCount > 11) {
      setError('Este modo aceita no máximo 22 jogadores para manter notas diferentes por dupla.');
      return;
    }

    const nextPairs = pairMode === 'auto' ? createAutoPairs(players) : manualPairs;
    const validPairs = nextPairs.every((pair) => pair[0] && pair[1] && pair[0] !== pair[1]);
    const uniquePlayers = new Set(nextPairs.flat().filter(Boolean));

    if (!validPairs || uniquePlayers.size !== players.length) {
      setError('Defina duplas completas, sem repetir jogadores.');
      return;
    }

    setError('');
    setPairs(nextPairs as Pair[]);
    setRoundNotes(createRoundNotes(pairCount));
    setCurrentRound(0);
    setRevealedNotes({});
    setGuesses({});
    setResults([]);
    setPhase('reveal');
    void playSoundEffect('start');
  }

  function selectGuess(pairIndex: number, guess: number) {
    setGuesses((current) => ({
      ...current,
      [pairIndex]: guess,
    }));
  }

  function finishRound() {
    if (!allGuessesDone) {
      setError('Todas as duplas precisam responder antes de terminar a rodada.');
      return;
    }

    setError('');
    const roundResult: RoundResult = {
      round: currentRound + 1,
      pairs: pairs.map((pair, pairIndex) => {
        const { owner, guesser } = getRoles(pair, currentRound);
        const note = roundNotes[pairIndex];
        const guess = guesses[pairIndex];

        return {
          pairIndex,
          owner,
          guesser,
          note,
          guess,
          correct: guess === note,
        };
      }),
    };

    setResults((current) => [...current, roundResult]);
    setPhase('result');
    void playSoundEffect('reveal');
  }

  function goNextRound() {
    if (currentRound + 1 >= roundsCount) {
      setPhase('summary');
      return;
    }

    setCurrentRound((current) => current + 1);
    setRoundNotes(createRoundNotes(pairs.length));
    setRevealedNotes({});
    setGuesses({});
    setPhase('reveal');
  }

  const errorText = error ? (
    <AppText tone="danger" align="center">
      {error}
    </AppText>
  ) : null;

  if (players.length < 4 || players.length % 2 !== 0) {
    return (
      <GameScreen center>
        <EmptyState
          title="Jogadores insuficientes"
          description="Adivinhe a Nota precisa de pelo menos 4 jogadores e número par de participantes."
          icon="people-outline"
        />
        <AppButton label="Voltar" icon="arrow-back-outline" onPress={() => router.back()} />
      </GameScreen>
    );
  }

  if (phase === 'config') {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Adivinhe a Nota
        </AppText>
        <AppText variant="title" align="center">
          Configure a rodada
        </AppText>
        <AppText align="center">Escolha como formar as duplas e quantas rodadas jogar.</AppText>

        <Card style={styles.section}>
          <AppText variant="subtitle">Duplas</AppText>
          <OptionButton label="Sortear automaticamente" icon="shuffle-outline" selected={pairMode === 'auto'} onPress={() => setPairMode('auto')} />
          <OptionButton label="Definir manualmente" icon="hand-left-outline" selected={pairMode === 'manual'} onPress={() => setPairMode('manual')} />

          {pairMode === 'manual' ? (
            manualPairs.map((pair, pairIndex) => (
              <View key={pairIndex} style={styles.section}>
                <AppText variant="eyebrow">Dupla {pairIndex + 1}</AppText>
                {[0, 1].map((slotIndex) => (
                  <View key={slotIndex} style={styles.slot}>
                    <AppText variant="caption">Jogador {slotIndex + 1}</AppText>
                    {pair[slotIndex] ? (
                      <Chip label={`${pair[slotIndex]}  ✕`} selected onPress={() => clearManualSlot(pairIndex, slotIndex)} />
                    ) : (
                      <View style={styles.row}>
                        {players
                          .filter((player) => !selectedPlayers.includes(player))
                          .map((player) => (
                            <Chip key={player} label={player} onPress={() => updateManualPair(pairIndex, slotIndex, player)} />
                          ))}
                      </View>
                    )}
                  </View>
                ))}
              </View>
            ))
          ) : (
            <AppText variant="caption">As duplas serão sorteadas quando o jogo começar.</AppText>
          )}
        </Card>

        <Card style={styles.section}>
          <AppText variant="subtitle">Rodadas</AppText>
          <View style={styles.stepper}>
            <AppButton label="−" variant="secondary" style={styles.stepperButton} onPress={() => setRoundsCount((current) => Math.max(1, current - 1))} />
            <AppText variant="display" align="center" style={styles.stepperValue}>
              {roundsCount}
            </AppText>
            <AppButton label="+" variant="secondary" style={styles.stepperButton} onPress={() => setRoundsCount((current) => Math.min(10, current + 1))} />
          </View>
        </Card>

        {errorText}
        <AppButton label="Começar partida" icon="play-outline" onPress={startGame} />
      </GameScreen>
    );
  }

  if (phase === 'reveal') {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Rodada {currentRound + 1} de {roundsCount}
        </AppText>
        <AppText variant="title" align="center">
          Notas secretas
        </AppText>
        <AppText align="center">Cada dono da nota deve revelar apenas o próprio cartão.</AppText>

        {pairs.map((pair, pairIndex) => {
          const { owner, guesser } = getRoles(pair, currentRound);
          const isRevealed = revealedNotes[pairIndex];

          return (
            <Card key={pairIndex} style={styles.section}>
              <AppText variant="subtitle">Dupla {pairIndex + 1}</AppText>
              <AppText>Sabe a nota: {owner}</AppText>
              <AppText>Vai adivinhar: {guesser}</AppText>
              <AppButton
                label={isRevealed ? `Nota: ${roundNotes[pairIndex]}` : 'Ver nota secreta'}
                icon={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                variant="secondary"
                onPress={() => setRevealedNotes((current) => ({ ...current, [pairIndex]: !current[pairIndex] }))}
              />
            </Card>
          );
        })}

        <AppButton label="Hora de adivinhar" icon="arrow-forward-outline" onPress={() => setPhase('guess')} />
      </GameScreen>
    );
  }

  if (phase === 'guess') {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Rodada {currentRound + 1} de {roundsCount}
        </AppText>
        <AppText variant="title" align="center">
          Tentativas
        </AppText>
        <AppText align="center">Todas as duplas respondem nesta tela. A rodada só termina quando todo mundo escolher.</AppText>

        {pairs.map((pair, pairIndex) => {
          const { owner, guesser } = getRoles(pair, currentRound);
          const selectedGuess = guesses[pairIndex];

          return (
            <Card key={pairIndex} style={styles.section}>
              <AppText variant="subtitle">Dupla {pairIndex + 1}</AppText>
              <AppText>
                {owner} dá pistas para {guesser}
              </AppText>
              <View style={styles.row}>
                {Array.from({ length: 11 }, (_, note) => (
                  <Chip key={note} label={String(note)} selected={selectedGuess === note} onPress={() => selectGuess(pairIndex, note)} />
                ))}
              </View>
            </Card>
          );
        })}

        {errorText}
        <AppButton label="Ver resultado da rodada" icon="flag-outline" disabled={!allGuessesDone} onPress={finishRound} />
      </GameScreen>
    );
  }

  if (phase === 'result' && currentRoundResult) {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Resultado
        </AppText>
        <AppText variant="title" align="center">
          Rodada {currentRound + 1}
        </AppText>
        <AppText align="center">Notas e palpites de todas as duplas.</AppText>

        {currentRoundResult.pairs.map((result) => (
          <Card key={result.pairIndex} style={styles.section}>
            <View style={styles.rowBetween}>
              <AppText variant="subtitle">Dupla {result.pairIndex + 1}</AppText>
              <AppText variant="subtitle" tone={result.correct ? 'success' : 'danger'}>
                {result.correct ? 'Acertou' : 'Errou'}
              </AppText>
            </View>
            <AppText>
              {result.owner} deu pistas para {result.guesser}
            </AppText>
            <AppText>
              Nota correta: {result.note} · Palpite: {result.guess}
            </AppText>
          </Card>
        ))}

        <AppButton
          label={currentRound + 1 < roundsCount ? 'Próxima rodada' : 'Ver resumo final'}
          icon="arrow-forward-outline"
          onPress={goNextRound}
        />
      </GameScreen>
    );
  }

  const flatResults = results.flatMap((result) => result.pairs);
  const correctCount = flatResults.filter((result) => result.correct).length;

  return (
    <GameScreen>
      <AppText variant="eyebrow" align="center">
        Fim de jogo
      </AppText>
      <AppText variant="title" align="center">
        Resumo final
      </AppText>
      <HighlightCard label="Acertos" value={`${correctCount} de ${flatResults.length}`} tone="success" />

      {results.map((roundResult) => (
        <Card key={roundResult.round} style={styles.rowBetween}>
          <AppText variant="subtitle">Rodada {roundResult.round}</AppText>
          <AppText>
            {roundResult.pairs.filter((result) => result.correct).length} acertos de {roundResult.pairs.length}
          </AppText>
        </Card>
      ))}

      <SimilarGames />
        <AppButton label="Voltar ao início" icon="home-outline" onPress={() => router.replace('/')} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  slot: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepperButton: { width: 56 },
  stepperValue: { flex: 1 }
});
