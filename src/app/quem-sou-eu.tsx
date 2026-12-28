import { bestHighlight } from '../games/engine/matchHighlights';
import { NeutralSkipButton } from '../components/NeutralSkipButton';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard } from '../components/game';
import {
  currentIdentity,
  guessPoints,
  turnPartners,
  turnPlayer,
  WHO_AM_I_MIN_PLAYERS,
  whoAmICategories,
  whoAmIModule,
  whoAmIRanking,
  type WhoAmICategory,
  type WhoAmIConfig,
  type WhoAmIState
} from '../games/who-am-i/state';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useOnlineSeat } from '../online/match/OnlineMatchContext';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Quem Sou Eu?';

export default function WhoAmIScreen() {
  const players = useGamePlayers();
  const online = Boolean(useOnlineSeat());
  const match = useLocalMatch(whoAmIModule, players, 'quem-sou-eu');
  const { state } = match;

  if (players.length < WHO_AM_I_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={WHO_AM_I_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow="Celular na testa" title={NAME} art={getGameArt('quem-sou-eu')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={whoAmIRanking(state)} highlights={bestHighlight('Adivinhou com menos perguntas', state.guesses ?? [], 'perguntas', true)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }
  if (state.phase === 'playing') return <Playing state={state} dispatch={match.dispatch} />;

  const player = turnPlayer(state);
  const identity = currentIdentity(state);
  const isLast = state.turn + 1 >= state.totalTurns;
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.turn + 1} total={state.totalTurns} label={`Vez de ${player}`} />
      {state.phase === 'intro' ? (
        <>
          <HighlightCard label="Agora é a vez de" value={player}>
            <AppText align="center">{`Categoria: ${identity.category}`}</AppText>
          </HighlightCard>
          <AppText align="center">
            {online
              ? `${player}: o grupo vai ver quem você é na tela deles, você não. Faça perguntas de sim ou não.`
              : `${player}: segure o celular na testa com a tela virada para o grupo, sem olhar. Faça perguntas de sim ou não.`}
          </AppText>
          <AppText align="center" variant="caption">
            {turnPartners(state).length > 0
              ? `Só ${turnPartners(state).join(' e ')} responde (é a dupla). O grupo toca em "+1 pergunta" a cada pergunta feita.`
              : 'O grupo responde e toca em "+1 pergunta" a cada pergunta feita.'}
          </AppText>
          <AppButton
            label={online ? 'Começar partida' : 'Celular na testa, começar'}
            icon="play-outline"
            onPress={() => {
              void playSoundEffect('start');
              match.dispatch({ type: 'START', now: Date.now() });
            }}
          />
        </>
      ) : null}
      {state.phase === 'summary' ? (
        <>
          <HighlightCard label={`${player} era`} value={identity.name} tone={state.outcome === 'guessed' ? 'success' : 'default'}>
            <AppText align="center">
              {state.outcome === 'guessed'
                ? `Acertou com ${state.questions} pergunta(s): +${guessPoints(state.questions)}`
                : state.outcome === 'timeout'
                  ? 'O tempo acabou.'
                  : 'Passou a vez.'}
            </AppText>
          </HighlightCard>
          <Scoreboard rows={whoAmIRanking(state)} />
          <AppButton label={isLast ? 'Ver resultado final' : 'Próximo jogador'} icon="arrow-forward-outline" onPress={() => match.dispatch({ type: 'NEXT' })} />
        </>
      ) : null}
    </GameScreen>
  );
}

function Playing({ state, dispatch }: { state: WhoAmIState; dispatch: (action: Parameters<typeof whoAmIModule.applyAction>[1]) => void }) {
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('timeUp');
    dispatch({ type: 'FINISH', outcome: 'timeout' });
  });
  const identity = currentIdentity(state);
  return (
    <GameScreen>
      <CountdownBar secondsLeft={left} total={state.config.seconds} endsAt={state.endsAt} />
      <Card style={styles.card}>
        <AppText variant="eyebrow" align="center">
          {identity.category}
        </AppText>
        <AppText variant="display" align="center">
          {identity.name}
        </AppText>
      </Card>
      <View style={styles.row}>
        <Chip label={`${state.questions} pergunta(s)`} selected />
        <Chip label={`vale ${guessPoints(state.questions)} se acertar agora`} />
      </View>
      <View style={styles.row}>
        <AppButton label="Desfazer" icon="arrow-undo-outline" variant="secondary" onPress={() => dispatch({ type: 'UNDO_QUESTION' })} style={styles.flex} />
        <AppButton
          label="+1 pergunta"
          icon="add-outline"
          variant="secondary"
          onPress={() => {
            void hapticTap();
            dispatch({ type: 'QUESTION' });
          }}
          style={styles.flex}
        />
      </View>
      <AppButton
        label="Acertou!"
        icon="checkmark-circle-outline"
        onPress={() => {
          void hapticSuccess();
          void playSoundEffect('correct');
          dispatch({ type: 'FINISH', outcome: 'guessed' });
        }}
      />
      {!state.questions ? <NeutralSkipButton label="Pular personagem" available={Boolean(state.reserve?.length)} onPress={() => dispatch({ type: 'SKIP', id: identity.id, now: Date.now() })} /> : null}
      <AppButton label="Desistir" icon="flag-outline" variant="ghost" onPress={() => dispatch({ type: 'FINISH', outcome: 'gave-up' })} />
    </GameScreen>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: WhoAmIConfig) => void }) {
  const pairs = usePairs(players);
  const [seconds, setSeconds] = useState(120);
  const [turnsPerPlayer, setTurns] = useState(1);
  const [categories, setCategories] = useState<WhoAmICategory[]>([...whoAmICategories]);
  const toggle = (id: WhoAmICategory) => setCategories((current) => (current.includes(id) ? (current.length === 1 ? current : current.filter((item) => item !== id)) : [...current, id]));
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('quem-sou-eu')} onBack={() => router.back()} />
      <ChoiceChips label="Tempo por vez" options={[60, 90, 120, 180] as const} value={seconds as 60 | 90 | 120 | 180} onChange={setSeconds} format={(value) => `${value / 60 >= 1 && value % 60 === 0 ? `${value / 60} min` : `${value} s`}`} />
      <ChoiceChips label="Vezes por jogador" options={[1, 2, 3] as const} value={turnsPerPlayer as 1 | 2 | 3} onChange={setTurns} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        <AppText variant="caption">Para começar, tente “Eu existo de verdade?”, “Caibo numa mochila?” ou “Trabalho ao ar livre?”. Se ninguém conhecer, pule.</AppText>
        <View style={styles.chips}>
          {whoAmICategories.map((category) => (
            <Chip key={category} label={category} selected={categories.includes(category)} onPress={() => toggle(category)} />
          ))}
        </View>
      </Card>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Na sua vez, só a sua dupla responde às perguntas. Acertou: os pontos vão para a dupla."
      />
      <AppButton label="Começar partida" icon="play-outline" onPress={() => onStart({ seconds, turnsPerPlayer, categories, teams: pairs.activeTeams })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  card: { gap: spacing.sm, paddingVertical: spacing.xl, alignItems: 'center' }
});
