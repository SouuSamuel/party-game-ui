import { bestHighlight, countAchievements } from '../games/engine/matchHighlights';
import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, RoundBadge, Scoreboard } from '../components/game';
import { CLUE_MIN_PLAYERS, clueModule, clueRanking, currentCard, turnExplainer, turnPoints, turnTeam, type ClueConfig, type ClueMode, type ClueState } from '../games/clue/state';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Mega Resenha';
const modeLabels: Record<ClueMode, string> = { livre: 'Livre', proibida: 'Palavra Proibida', cinco: 'Descreva em 5' };

export default function ClueScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(clueModule, players, 'mega-resenha');
  const { state } = match;

  if (players.length < CLUE_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={CLUE_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config onStart={match.start} playerCount={players.length} />;

  const header = <AppHeader eyebrow={modeLabels[state.config.mode]} title={NAME} art={getGameArt('mega-resenha')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={clueRanking(state)} highlights={bestHighlight('Mais palavras acertadas', countAchievements(state.ledger, p => p > 0), 'palavras')} onPlayAgain={match.playAgain} onChangeSettings={match.reset}>
          <Teams state={state} />
        </FinalPanel>
      </GameScreen>
    );
  }

  if (state.phase === 'playing') return <Playing state={state} onMark={(result) => match.dispatch({ type: 'MARK', result })} onEnd={() => match.dispatch({ type: 'END' })} />;

  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.turn + 1} total={state.totalTurns} label={turnTeam(state).name} />
      {state.phase === 'intro' ? <Intro state={state} onStart={() => match.dispatch({ type: 'START', now: Date.now() })} /> : null}
      {state.phase === 'summary' ? <Summary state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function Teams({ state }: { state: ClueState }) {
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">Times</AppText>
      {state.teams.map((team) => (
        <AppText key={team.name}>{`${team.name}: ${team.members.join(', ')}`}</AppText>
      ))}
    </Card>
  );
}

function Intro({ state, onStart }: { state: ClueState; onStart: () => void }) {
  const explainer = turnExplainer(state);
  const team = turnTeam(state);
  const guessers = team.members.filter((member) => member !== explainer);
  const rule =
    state.config.mode === 'proibida'
      ? 'Não pode falar a palavra nem as palavras proibidas do cartão. Os outros times fiscalizam!'
      : state.config.mode === 'cinco'
        ? 'Use no máximo 5 palavras de dica por cartão. Gestos não valem.'
        : 'Explique sem falar a palavra nem partes dela.';
  return (
    <>
      {state.turn === 0 ? <Teams state={state} /> : null}
      <HighlightCard label={`Vez do ${team.name}`} value={explainer}>
        <AppText align="center">{`explica para ${guessers.join(', ') || 'o time'}`}</AppText>
      </HighlightCard>
      <AppText align="center">{rule}</AppText>
      <AppText align="center" variant="caption">{`${state.config.seconds} segundos. Entregue o celular para ${explainer}.`}</AppText>
      <AppButton
        label={`Sou ${explainer}, começar`}
        icon="play-outline"
        onPress={() => {
          void playSoundEffect('start');
          onStart();
        }}
      />
    </>
  );
}

function Playing({ state, onMark, onEnd }: { state: ClueState; onMark: (result: 'correct' | 'skip' | 'taboo') => void; onEnd: () => void }) {
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('timeUp');
    void hapticSuccess();
    onEnd();
  });
  const card = currentCard(state);
  const score = turnPoints(state);
  return (
    <GameScreen>
      <View style={styles.rowBetween}>
        <Chip label={turnTeam(state).name} selected />
        <Chip label={`${score >= 0 ? '+' : ''}${score} no turno`} />
      </View>
      <CountdownBar secondsLeft={left} total={state.config.seconds} endsAt={state.endsAt} />
      <Card style={styles.card}>
        {card.category ? <AppText variant="eyebrow" align="center">{card.category}</AppText> : null}
        <AppText variant="display" align="center">
          {card.word}
        </AppText>
        {card.forbidden ? (
          <View style={styles.forbidden}>
            <AppText variant="caption" tone="danger" align="center">
              Proibidas
            </AppText>
            {card.forbidden.map((word) => (
              <AppText key={word} variant="subtitle" tone="danger" align="center">
                {word}
              </AppText>
            ))}
          </View>
        ) : null}
        {state.config.mode === 'cinco' ? <AppText variant="caption" align="center">Máximo de 5 palavras de dica</AppText> : null}
      </Card>
      <AppButton
        label="Acertou"
        icon="checkmark-circle-outline"
        onPress={() => {
          void hapticTap();
          void playSoundEffect('correct');
          onMark('correct');
        }}
      />
      <View style={styles.row}>
        <AppButton label={state.config.skipPenalty ? 'Pular (-1)' : 'Pular'} icon="play-skip-forward-outline" variant="secondary" onPress={() => onMark('skip')} style={styles.flex} />
        <AppButton
          label={state.config.mode === 'proibida' ? 'Falou proibida (-1)' : 'Errou a regra (-1)'}
          icon="alert-circle-outline"
          variant="danger"
          onPress={() => {
            void playSoundEffect('wrong');
            onMark('taboo');
          }}
          style={styles.flex}
        />
      </View>
      <AppButton label="Encerrar turno" icon="stop-outline" variant="ghost" onPress={onEnd} />
    </GameScreen>
  );
}

function Summary({ state, onNext }: { state: ClueState; onNext: () => void }) {
  useEffect(() => {
    void hapticSuccess();
  }, [state.turn]);
  const score = turnPoints(state);
  const isLast = state.turn + 1 >= state.totalTurns;
  const label = { correct: 'acertou', skip: 'pulou', taboo: 'errou a regra' } as const;
  return (
    <>
      <HighlightCard label={`${turnTeam(state).name} fez`} value={`${score >= 0 ? '+' : ''}${score}`} tone={score > 0 ? 'success' : 'default'} />
      {state.turnLog.length > 0 ? (
        <Card style={styles.section}>
          {state.turnLog.map((entry, index) => (
            <View key={`${entry.word}-${index}`} style={styles.rowBetween}>
              <AppText variant="subtitle" style={styles.flex}>
                {entry.word}
              </AppText>
              <AppText variant="caption" tone={entry.result === 'correct' ? 'success' : entry.result === 'taboo' ? 'danger' : 'muted'}>
                {label[entry.result]}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}
      <Scoreboard rows={clueRanking(state)} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próximo turno'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ onStart, playerCount }: { onStart: (config: ClueConfig) => void; playerCount: number }) {
  const maxTeams = Math.max(2, Math.min(4, Math.floor(playerCount / 2)));
  const teamOptions = [2, 3, 4].filter((count) => count <= maxTeams);
  const [mode, setMode] = useState<ClueMode>('livre');
  const [teams, setTeams] = useState(2);
  const [seconds, setSeconds] = useState(60);
  const [turnsPerTeam, setTurns] = useState(3);
  const [skipPenalty, setSkipPenalty] = useState(false);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('mega-resenha')} onBack={() => router.back()} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Modo</AppText>
        <OptionButton label="Livre" description="Explique como quiser, sem falar a palavra." icon="chatbubble-ellipses-outline" selected={mode === 'livre'} onPress={() => setMode('livre')} />
        <OptionButton label="Palavra Proibida" description="Cada cartão tem 4 palavras que não podem ser ditas." icon="ban-outline" selected={mode === 'proibida'} onPress={() => setMode('proibida')} />
        <OptionButton label="Descreva em 5" description="No máximo cinco palavras de dica por cartão." icon="hand-right-outline" selected={mode === 'cinco'} onPress={() => setMode('cinco')} />
      </Card>
      <ChoiceChips label="Times (sorteados)" options={teamOptions} value={Math.min(teams, maxTeams)} onChange={setTeams} />
      <ChoiceChips label="Tempo por turno" options={[45, 60, 90] as const} value={seconds as 45 | 60 | 90} onChange={setSeconds} format={(value) => `${value} s`} />
      <ChoiceChips label="Turnos por time" options={[2, 3, 4, 5] as const} value={turnsPerTeam as 2 | 3 | 4 | 5} onChange={setTurns} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Pular</AppText>
        <View style={styles.chips}>
          <Chip label="Sem custo" selected={!skipPenalty} onPress={() => setSkipPenalty(false)} />
          <Chip label="Custa 1 ponto" selected={skipPenalty} onPress={() => setSkipPenalty(true)} />
        </View>
      </Card>
      <AppButton label="Sortear times e começar" icon="shuffle-outline" onPress={() => onStart({ mode, teams: Math.min(teams, maxTeams), seconds, turnsPerTeam, skipPenalty })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  card: { gap: spacing.sm, paddingVertical: spacing.xl, alignItems: 'center' },
  forbidden: { gap: 4, marginTop: spacing.sm }
});
