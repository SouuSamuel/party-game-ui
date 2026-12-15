import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, HighlightCard } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard, Stepper } from '../components/game';
import { callerOf, currentTurnPlayer, DOUBT_MIN_PLAYERS, performerOf, doubtModule, doubtRanking, type DoubtAction, type DoubtConfig, type DoubtState } from '../games/writing/doubt';
import { parsePlayersParam } from '../games/players';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Desafio do Duvido';

export default function DoubtScreen() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(doubtModule, players);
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
        <FinalPanel rows={doubtRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const challenge = state.challenges[state.round];
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.round + 1} total={state.challenges.length} />
      <HighlightCard label={state.teams ? 'Quantos o seu parceiro consegue citar?' : 'Quantos você consegue citar?'} value={challenge.text} />
      {state.phase === 'bidding' ? <Bidding key={`${state.round}-${state.turn}`} state={state} dispatch={match.dispatch} /> : null}
      {state.phase === 'proving' ? <Proving state={state} dispatch={match.dispatch} /> : null}
      {state.phase === 'result' ? <Result state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function Bidding({ state, dispatch }: { state: DoubtState; dispatch: (action: DoubtAction) => void }) {
  const player = currentTurnPlayer(state);
  const pairs = Boolean(state.teams);
  const caller = callerOf(state, player);
  const partner = performerOf(state, player);
  const lastClaim = state.bidder ? (pairs ? `${callerOf(state, state.bidder)} disse que ${performerOf(state, state.bidder)} consegue ${state.bid}.` : `${state.bidder} disse que consegue ${state.bid}.`) : '';
  const [value, setValue] = useState(state.bid + 1);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{pairs ? `Vez de ${caller} (dupla de ${partner})` : `Vez de ${player}`}</AppText>
      <AppText>
        {state.bidder
          ? `${lastClaim} Aumente a aposta ou duvide.`
          : pairs
            ? `Abra a aposta: quantos itens ${partner} consegue citar?`
            : 'Abra a aposta: quantos itens você consegue citar?'}
      </AppText>
      <Stepper label={pairs ? `Acho que ${partner} fala` : 'Eu consigo'} value={value} onChange={setValue} min={state.bid + 1} max={50} />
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
          label={`Duvido que ${performerOf(state, state.bidder)} consegue ${state.bid}!`}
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
    void playSoundEffect('error');
    dispatch({ type: 'TIME_UP' });
  });
  return (
    <>
      <CountdownBar secondsLeft={left} total={state.config.seconds} />
      <Card style={styles.center}>
        <AppText variant="eyebrow" align="center">{`${performerOf(state, state.bidder)} precisa de ${state.bid}`}</AppText>
        <AppText variant="display" align="center">{`${state.count} / ${state.bid}`}</AppText>
        <AppText variant="caption" align="center">{`${state.teams ? `A dupla ${state.doubter}` : state.doubter} duvidou. O grupo conta cada item válido.`}</AppText>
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
    void playSoundEffect(state.success ? 'correct' : 'roundEnd');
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
  const [rounds, setRounds] = useState(6);
  const [seconds, setSeconds] = useState(30);
  const pairs = usePairs(players);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('duvido')} onBack={() => router.back()} />
      <AppText align="center">Na sua vez, aumente a aposta ou duvide de quem apostou por último. Cumpriu: quem apostou ganha os pontos. Falhou: quem duvidou ganha.</AppText>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Em cada rodada um da dupla aposta no parceiro (acho que o Bruno fala 5). Quem levou o duvido tem que cumprir, e os pontos vão para a dupla."
      />
      <ChoiceChips label="Desafios" options={[4, 6, 10] as const} value={rounds as 4 | 6 | 10} onChange={setRounds} />
      <ChoiceChips label="Tempo para cumprir" options={[30, 45, 60] as const} value={seconds as 30 | 45 | 60} onChange={setSeconds} format={(value) => `${value} s`} />
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ rounds, seconds, teams: pairs.activeTeams })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  center: { gap: spacing.xs, paddingVertical: spacing.lg }
});
