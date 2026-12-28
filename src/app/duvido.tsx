import { bestHighlight } from '../games/engine/matchHighlights';
import { doubtCategories } from '../games/writing/content';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, HighlightCard } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard, Stepper } from '../components/game';
import { callerOf, canSkipDoubtChallenge, currentTurnPlayer, DOUBT_MIN_PLAYERS, performerOf, doubtModule, doubtRanking, type DoubtAction, type DoubtConfig, type DoubtState } from '../games/writing/doubt';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Desafio do Duvido';

export default function DoubtScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(doubtModule, players, 'duvido');
  const { state } = match;

  if (players.length < DOUBT_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={DOUBT_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow="Aposte no que você sabe" title={NAME} art={getGameArt('duvido')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={doubtRanking(state)} highlights={bestHighlight('Maior aposta cumprida', state.successes ?? [], 'itens')} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const challenge = state.challenges[state.round];
  return (
    <GameScreen key={`${state.round}-${state.phase}-${state.turn}`}>
      {header}
      <RoundBadge round={state.round + 1} total={state.challenges.length} />
      {state.phase === 'result' ? <HighlightCard label="Tema" value={challenge.text} /> : <TurnCard state={state} />}
      {state.phase === 'bidding' && !state.bidder ? (
        canSkipDoubtChallenge(state) ? (
          <>
            <AppButton label="Pular desafio" icon="play-skip-forward-outline" variant="secondary" onPress={() => match.dispatch({ type: 'SKIP_CHALLENGE', challengeId: challenge.id })} />
            <AppText variant="caption" align="center">Ninguém conhece o tema? Troque sem perder pontos ou rodadas.</AppText>
          </>
        ) : <AppText variant="caption" align="center">Não há outros desafios disponíveis para trocar.</AppText>
      ) : null}
      {state.phase === 'bidding' ? <Bidding key={`${state.round}-${state.turn}`} state={state} dispatch={match.dispatch} /> : null}
      {state.phase === 'proving' ? <Proving state={state} dispatch={match.dispatch} /> : null}
      {state.phase === 'result' ? <Result state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function TurnCard({ state }: { state: DoubtState }) {
  const { colors } = useAppTheme();
  const proving = state.phase === 'proving';
  const unit = currentTurnPlayer(state);
  const name = proving ? performerOf(state, state.bidder) : callerOf(state, unit);
  const instruction = proving
    ? `Cite ${state.bid} ${state.bid === 1 ? 'item' : 'itens'}. O grupo faz a contagem.`
    : state.bidder ? 'Aumente a aposta ou duvide.' : 'Faça a primeira aposta.';
  return (
    <View style={[styles.turn, { backgroundColor: colors.surface }]}>
      <View accessible accessibilityLiveRegion="polite" style={[styles.turnName, { backgroundColor: colors.accent }]}>
        <AppText variant="eyebrow" align="center" style={{ color: colors.onAccent }}>Vez de</AppText>
        <AppText variant="title" align="center" style={{ color: colors.onAccent }}>{name}</AppText>
        <AppText align="center" style={{ color: colors.onAccent }}>{instruction}</AppText>
      </View>
      <AppText variant="subtitle" align="center" style={styles.topic}>{state.challenges[state.round].text}</AppText>
    </View>
  );
}

function Bidding({ state, dispatch }: { state: DoubtState; dispatch: (action: DoubtAction) => void }) {
  const player = currentTurnPlayer(state);
  const pairs = Boolean(state.teams);
  const partner = performerOf(state, player);
  const lastClaim = state.bidder ? (pairs ? `${callerOf(state, state.bidder)} disse que ${performerOf(state, state.bidder)} consegue ${state.bid}.` : `${state.bidder} disse que consegue ${state.bid}.`) : '';
  const [value, setValue] = useState(state.bid + 1);
  return (
    <Card style={styles.section}>
      {lastClaim ? <AppText>{lastClaim}</AppText> : null}
      <Stepper label={pairs ? `${partner} consegue citar` : 'Eu consigo'} value={value} onChange={setValue} min={state.bid + 1} max={50} />
      <AppButton
        label={`Apostar ${value}`}
        icon="trending-up-outline"
        onPress={() => {
          void hapticTap();
          dispatch({ type: 'BID', value });
        }}
      />
      {state.bidder ? (
        <AppButton
          label={`Duvido que ${performerOf(state, state.bidder)} consiga ${state.bid}!`}
          icon="flame-outline"
          variant="danger"
          onPress={() => {
            void playSoundEffect('start');
            dispatch({ type: 'DOUBT', now: Date.now() });
          }}
        />
      ) : null}
    </Card>
  );
}

function Proving({ state, dispatch }: { state: DoubtState; dispatch: (action: DoubtAction) => void }) {
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('timeUp');
    dispatch({ type: 'TIME_UP' });
  });
  return (
    <>
      <CountdownBar secondsLeft={left} total={state.config.seconds} endsAt={state.endsAt} />
      <Card style={styles.center}>
        <AppText variant="display" align="center">{`${state.count} / ${state.bid}`}</AppText>
        <AppText variant="caption" align="center">{`${state.teams ? `A dupla ${state.doubter}` : state.doubter} duvidou.`}</AppText>
      </Card>
      <AppButton
        label="+1 item válido"
        icon="add-circle-outline"
        onPress={() => {
          void hapticTap();
          dispatch({ type: 'COUNT', delta: 1 });
        }}
      />
      <View style={styles.row}>
        <AppButton label="Desfazer" icon="arrow-undo-outline" variant="secondary" onPress={() => dispatch({ type: 'COUNT', delta: -1 })} style={styles.flex} />
        <AppButton label="Desistiu" icon="flag-outline" variant="ghost" onPress={() => dispatch({ type: 'GIVE_UP' })} style={styles.flex} />
      </View>
    </>
  );
}

function Result({ state, onNext }: { state: DoubtState; onNext: () => void }) {
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect(state.success ? 'correct' : 'wrong');
  }, [state.round, state.success]);
  const winner = state.success ? state.bidder : state.doubter;
  return (
    <>
      <HighlightCard label={state.success ? 'Cumpriu a aposta!' : 'Não conseguiu!'} value={`${winner} +${state.bid}`} tone={state.success ? 'success' : 'danger'} />
      <Scoreboard rows={doubtRanking(state)} gained={winner ? { [winner]: state.bid } : {}} />
      <AppButton label={state.round + 1 >= state.challenges.length ? 'Ver resultado final' : 'Próximo desafio'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: DoubtConfig) => void }) {
  const [topic, setTopic] = useState("Tudo misturado");
  const [rounds, setRounds] = useState(6);
  const [seconds, setSeconds] = useState(30);
  const pairs = usePairs(players);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('duvido')} onBack={() => router.back()} />
      <AppText align="center">Na sua vez, aumente a aposta ou duvide de quem apostou por último. Cumpriu: quem apostou ganha os pontos. Falhou: quem duvidou ganha. Se ninguém conhecer o tema, pule antes da primeira aposta, sem perder pontos.</AppText>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Em cada rodada um da dupla aposta no parceiro (acho que o Bruno fala 5). Quem levou o duvido tem que cumprir, e os pontos vão para a dupla."
      />
      <ChoiceChips label="Tema • o desafio é surpresa" options={["Tudo misturado", ...doubtCategories]} value={topic} onChange={setTopic} />
      <ChoiceChips label="Desafios" options={[4, 6, 10] as const} value={rounds as 4 | 6 | 10} onChange={setRounds} />
      <ChoiceChips label="Tempo para cumprir" options={[30, 45, 60] as const} value={seconds as 30 | 45 | 60} onChange={setSeconds} format={(value) => `${value} s`} />
      <AppButton label="Começar partida" icon="play-outline" onPress={() => onStart({ topic, rounds, seconds, teams: pairs.activeTeams })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  turn: { borderRadius: radii.card, overflow: 'hidden' },
  turnName: { padding: spacing.sm, gap: 2 },
  topic: { padding: spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  center: { gap: spacing.xs, paddingVertical: spacing.lg }
});
