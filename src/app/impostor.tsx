import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Animated, StyleSheet, View } from 'react-native';

import { AppButton, AppText, Card, Chip, EmptyState, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { impostorWords } from '../data/wordBank';
import { parsePlayersParam } from '../games/players';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { createDeck } from '../utils/gameUtils';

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
  const secret = useMemo(() => drawImpostorWord() as ImpostorWord, []);
  const impostorIndex = useMemo(() => Math.floor(Math.random() * players.length), [players.length]);

  const [phase, setPhase] = useState<Phase>('settings');
  const [hintEnabled, setHintEnabled] = useState(false);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [votes, setVotes] = useState<Record<string, number>>(() =>
    players.reduce((currentVotes, player) => ({ ...currentVotes, [player]: 0 }), {})
  );
  const revealAnim = useRef(new Animated.Value(0)).current;

  const currentPlayer = players[currentPlayerIndex];
  const impostor = players[impostorIndex];
  const isImpostor = currentPlayerIndex === impostorIndex;
  const voteLeaders = getVoteLeaders(votes);
  const crowdFoundImpostor = voteLeaders.includes(impostor);

  useEffect(() => {
    if (!showInfo) return;

    revealAnim.setValue(0);
    Animated.spring(revealAnim, {
      toValue: 1,
      friction: 8,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [revealAnim, showInfo]);

  function startReveal() {
    setCurrentPlayerIndex(0);
    setShowInfo(false);
    setPhase('reveal');
    void playSoundEffect('start');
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
        <EmptyState title="Jogadores insuficientes" description="Impostor precisa de pelo menos 4 jogadores." icon="people-outline" />
        <AppButton label="Voltar" icon="arrow-back-outline" onPress={() => router.back()} />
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
        <AppText align="center">Escolha se o impostor recebe uma dica relacionada à palavra.</AppText>
        <OptionButton
          label="Dar dica ao impostor"
          description={hintEnabled ? 'Ativado' : 'Desativado'}
          icon="bulb-outline"
          selected={hintEnabled}
          onPress={() => setHintEnabled((current) => !current)}
        />
        <AppButton label="Começar" icon="play-outline" onPress={startReveal} />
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
            void playSoundEffect(crowdFoundImpostor ? 'correct' : 'error');
          }}
        />
      </GameScreen>
    );
  }

  if (phase === 'result') {
    return (
      <GameScreen center>
        <AppText variant="eyebrow" align="center">
          Revelação
        </AppText>
        <AppText variant="title" align="center" tone={crowdFoundImpostor ? 'success' : 'danger'}>
          {crowdFoundImpostor ? 'A galera acertou' : 'O impostor escapou'}
        </AppText>
        <HighlightCard label="Impostor" value={impostor} />
        <Card style={styles.resultRow}>
          <View style={styles.resultItem}>
            <AppText variant="eyebrow" align="center">
              Palavra
            </AppText>
            <AppText variant="subtitle" align="center">
              {secret.word}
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
        <AppButton label="Voltar ao menu" icon="home-outline" onPress={() => router.replace('/')} />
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

      {!showInfo ? (
        <>
          <AppText align="center">Quando estiver sozinho com a tela, revele seu papel.</AppText>
          <AppButton label="Ver minha informação" icon="eye-outline" onPress={() => setShowInfo(true)} />
        </>
      ) : (
        <>
          <Animated.View style={{ opacity: revealAnim, transform: [{ scale: revealAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
            <HighlightCard
              label={isImpostor ? 'Seu papel' : 'Palavra secreta'}
              value={isImpostor ? 'Você é o impostor' : secret.word}
              tone={isImpostor ? 'danger' : 'default'}
            >
              {isImpostor && hintEnabled ? <AppText align="center">Dica: {secret.hint}</AppText> : null}
            </HighlightCard>
          </Animated.View>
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
