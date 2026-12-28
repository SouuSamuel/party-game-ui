import { FinalPanel } from '../components/game';
import { SimilarGames } from '../components/SimilarGames';
import { usePlayedGame } from '../hooks/useDiscovery';
import { NotEnoughPlayers } from '../components/game';
import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { FlipIn } from '../components/motion';

import { AppButton, AppText, Card, Chip, EmptyState, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { wordPairs, orientPair } from '../games/impostor/pairs';
import { impostorWords } from '../data/wordBank';
import { parsePlayersParam } from '../games/players';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { createDeck } from '../utils/gameUtils';

const drawPair = createDeck(wordPairs);
const drawImpostorWord = createDeck(impostorWords);

type Phase = 'settings' | 'reveal' | 'discussion' | 'vote' | 'result';
type ImpostorWord = {
  word: string;
  hint: string;
};

function getVoteLeaders(votes: Record<string, number>) {
  const entries = Object.entries(votes);
  const maxVotes = Math.max(...entries.map(([, count]) => count));

  if (maxVotes <= 0) return [];

  return entries.filter(([, count]) => count === maxVotes).map(([player]) => player);
}

export default function ImpostorGame() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const [secret, setSecret] = useState(() => drawImpostorWord() as ImpostorWord);
  const [impostorIndex, setImpostorIndex] = useState(() => Math.floor(Math.random() * players.length));

  const [phase, setPhase] = useState<Phase>('settings');
  const [hintEnabled, setHintEnabled] = useState(true);
  const [pair, setPair] = useState(() => orientPair(drawPair()));
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [votes, setVotes] = useState<Record<string, number>>(() =>
    players.reduce((currentVotes, player) => ({ ...currentVotes, [player]: 0 }), {})
  );

  const currentPlayer = players[currentPlayerIndex];
  const impostor = players[impostorIndex];
  const isImpostor = currentPlayerIndex === impostorIndex;
  const voteLeaders = getVoteLeaders(votes);
  const crowdFoundImpostor = voteLeaders.includes(impostor);

  usePlayedGame('impostor', phase !== 'settings');
  function startReveal() {
    setCurrentPlayerIndex(0);
    setShowInfo(false);
    setPhase('reveal');
    void playSoundEffect('turn');
  }

  function swapWord() {
    if (phase !== 'reveal' && phase !== 'result' && phase !== 'settings') return;
    setSecret(drawImpostorWord() as ImpostorWord);
    setPair(orientPair(drawPair()));
    setImpostorIndex(Math.floor(Math.random() * players.length));
    setVotes(Object.fromEntries(players.map(player => [player, 0])));
    startReveal();
  }

  function hideAndPass() {
    setShowInfo(false);

    if (currentPlayerIndex + 1 >= players.length) {
      setCurrentPlayerIndex((current) => current + 1);
      setPhase('discussion');
      return;
    }

    setCurrentPlayerIndex((current) => current + 1);
  }

  function addVote(player: string) {
    setVotes((currentVotes) => ({
      ...currentVotes,
      [player]: (currentVotes[player] ?? 0) + 1,
    }));
  }

  if (players.length < 4) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName="Impostor" gameId="impostor" minPlayers={4} />
      </GameScreen>
    );
  }

  if (phase === 'settings') {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Impostor
        </AppText>
        <AppText variant="title" align="center">
          Preparar rodada
        </AppText>
        <AppText align="center">Como o impostor vai jogar?</AppText>
        <OptionButton
          label="Só uma dica" description="O impostor sabe quem é e recebe apenas uma dica." selected={hintEnabled} onPress={() => setHintEnabled(true)} />
        <OptionButton label="Palavra parecida" description="Uma pessoa recebe outra palavra sem saber que é o impostor." selected={!hintEnabled} onPress={() => setHintEnabled(false)} />
        <AppButton label="Começar partida" icon="play-outline" onPress={swapWord} />
      </GameScreen>
    );
  }

  if (phase === 'discussion') {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Todos prontos
        </AppText>
        <AppText variant="title" align="center">
          Discussão
        </AppText>
        <AppText align="center">Conversem na vida real, observem as pistas e decidam quem parece estar fingindo.</AppText>
        <AppButton label="Ir para votação" icon="hand-left-outline" onPress={() => setPhase('vote')} />
      </GameScreen>
    );
  }

  if (phase === 'vote') {
    return (
      <GameScreen>
        <AppText variant="eyebrow" align="center">
          Votação
        </AppText>
        <AppText variant="title" align="center">
          Quem é o impostor?
        </AppText>
        <AppText align="center">Toque em um nome para somar 1 voto. Votos repetidos são permitidos nesta versão.</AppText>
        <View style={styles.list}>
          {players.map((player) => (
            <OptionButton
              key={player}
              label={player}
              description={`${votes[player] ?? 0} ${(votes[player] ?? 0) === 1 ? 'voto' : 'votos'}`}
              icon="person-outline"
              onPress={() => addVote(player)}
            />
          ))}
        </View>
        <AppButton
          label="Revelar impostor"
          icon="eye-outline"
          onPress={() => {
            setPhase('result');
            void playSoundEffect(crowdFoundImpostor ? 'correct' : 'wrong');
          }}
        />
      </GameScreen>
    );
  }

  if (phase === 'result') {
    return (
      <GameScreen center>
        <FinalPanel celebrationTitle={crowdFoundImpostor ? 'A galera acertou!' : 'O impostor escapou!'} onPlayAgain={swapWord} onChangeSettings={() => setPhase('settings')}>
        <HighlightCard label="Impostor" value={impostor} />
        <Card style={styles.resultRow}>
          <View style={styles.resultItem}>
            <AppText variant="eyebrow" align="center">
              Palavra
            </AppText>
            <AppText variant="subtitle" align="center">
              {hintEnabled ? secret.word : pair.common + ' • Impostor: ' + pair.other}
            </AppText>
          </View>
          <View style={styles.resultItem}>
            <AppText variant="eyebrow" align="center">
              Mais votado
            </AppText>
            <AppText variant="subtitle" align="center">
              {voteLeaders.length > 0 ? voteLeaders.join(', ') : 'Ninguém'}
            </AppText>
          </View>
        </Card>
        <AppText align="center">
          {crowdFoundImpostor ? 'O grupo encontrou o impostor na votação.' : 'O jogador mais votado não era o impostor.'}
        </AppText>
        </FinalPanel>
      </GameScreen>
    );
  }

  return (
    <GameScreen center>
      <AppText variant="eyebrow" align="center">
        Informação secreta
      </AppText>
      <AppText variant="title" align="center">
        Passe o celular para {currentPlayer}
      </AppText>

      <AppButton label="Trocar palavra e redistribuir cartas" icon="refresh-outline" variant="secondary" onPress={swapWord} />
      <AppText variant="caption" align="center">Todos recebem cartas novas. Nenhum ponto é perdido.</AppText>
      {!showInfo ? (
        <>
          <AppText align="center">Só você pode olhar. Memorize e esconda a carta.</AppText>
          <AppButton label="Ver minha carta" icon="eye-outline" onPress={() => {
            void playSoundEffect('reveal');
            setShowInfo(true);
          }} />
        </>
      ) : (
        <>
          <FlipIn>
            <HighlightCard
              label={hintEnabled && isImpostor ? 'Seu papel' : 'Palavra secreta'}
              value={!hintEnabled ? (isImpostor ? pair.other : pair.common) : isImpostor ? 'Você é o impostor' : secret.word}
              tone={hintEnabled && isImpostor ? 'danger' : 'default'}
            >
              {isImpostor && hintEnabled ? <AppText align="center">Dica: {secret.hint}</AppText> : null}
            </HighlightCard>
          </FlipIn>
          <AppButton label="Esconder e passar" icon="eye-off-outline" onPress={hideAndPass} />
        </>
      )}

      <View style={styles.progress}>
        <Chip label={`${currentPlayerIndex + 1} de ${players.length}`} icon="people-outline" />
      </View>
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  resultRow: { flexDirection: 'row', gap: spacing.sm },
  resultItem: { flex: 1, gap: 4 },
  progress: { alignItems: 'center' }
});
