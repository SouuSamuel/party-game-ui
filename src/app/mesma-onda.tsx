import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, TextField } from '../components/ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, PassPhoneCard, RoundBadge, Scoreboard } from '../components/game';
import { groupAnswers, normalizeAnswer, WAVE_MIN_PLAYERS, waveModule, waveRanking, type WaveConfig, type WaveState } from '../games/writing/wave';
import { parsePlayersParam } from '../games/players';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess } from '../utils/haptics';

const NAME = 'Mesma Onda';

export default function WaveScreen() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(waveModule, players);
  const { state } = match;

  if (players.length < WAVE_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={WAVE_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config onStart={match.start} />;

  const header = <AppHeader eyebrow="Pense igual ao grupo" title={NAME} icon="pulse-outline" onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={waveRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }
  if (state.phase === 'handoff') {
    const player = state.players[state.turn];
    return (
      <GameScreen center>
        <RoundBadge round={state.round + 1} total={state.prompts.length} label={`Resposta ${state.turn + 1} de ${state.players.length}`} />
        <PassPhoneCard playerName={player} instruction="Escreva sem ninguém ver." actionLabel={`Sou ${player}, escrever`} onReady={() => match.dispatch({ type: 'READY' })} />
      </GameScreen>
    );
  }

  const prompt = state.prompts[state.round];
  return (
    <GameScreen keyboard>
      {header}
      <RoundBadge round={state.round + 1} total={state.prompts.length} />
      <HighlightCard label="A palavra é" value={prompt.word} tone="accent" />
      {state.phase === 'intro' ? (
        <>
          <AppText align="center">Cada um escreve, em segredo, a primeira palavra que vier à cabeça. Você ganha 1 ponto para cada pessoa que escrever igual a você.</AppText>
          <AppButton label="Começar" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
        </>
      ) : null}
      {state.phase === 'write' ? <Write key={`${state.round}-${state.turn}`} state={state} onAnswer={(text) => match.dispatch({ type: 'ANSWER', text })} /> : null}
      {state.phase === 'reveal' ? <Reveal state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function Write({ state, onAnswer }: { state: WaveState; onAnswer: (text: string) => void }) {
  const [text, setText] = useState('');
  const player = state.players[state.turn];
  const valid = Boolean(normalizeAnswer(text));
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{`${player}, sua palavra`}</AppText>
      <TextField value={text} onChangeText={setText} placeholder="Uma palavra" autoFocus maxLength={40} returnKeyType="done" onSubmitEditing={() => valid && onAnswer(text)} accessibilityLabel="Sua palavra" />
      <AppButton label="Confirmar e esconder" icon="eye-off-outline" disabled={!valid} onPress={() => onAnswer(text)} />
    </Card>
  );
}

function Reveal({ state, onNext }: { state: WaveState; onNext: () => void }) {
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('roundEnd');
  }, [state.round]);
  const groups = groupAnswers(state.answers);
  return (
    <>
      <Card style={styles.section}>
        <AppText variant="subtitle">Respostas</AppText>
        {groups.map((group) => (
          <View key={group.text} style={styles.group}>
            <View style={styles.rowBetween}>
              <AppText variant="subtitle" tone={group.players.length > 1 ? 'success' : 'default'}>
                {group.text}
              </AppText>
              {group.players.length > 1 ? <Chip label={`${group.players.length} na mesma onda`} selected /> : null}
            </View>
            <AppText variant="caption">{group.players.join(', ')}</AppText>
          </View>
        ))}
      </Card>
      <Scoreboard rows={waveRanking(state)} gained={state.gained} />
      <AppButton label={state.round + 1 >= state.prompts.length ? 'Ver resultado final' : 'Próxima palavra'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ onStart }: { onStart: (config: WaveConfig) => void }) {
  const [rounds, setRounds] = useState(8);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} icon="pulse-outline" onBack={() => router.back()} />
      <ChoiceChips label="Rodadas" options={[5, 8, 12] as const} value={rounds as 5 | 8 | 12} onChange={setRounds} />
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ rounds })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  group: { gap: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }
});
