import { FinalPanel } from '../components/game';
import { NeutralSkipButton } from '../components/NeutralSkipButton';
import { SimilarGames } from '../components/SimilarGames';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, TextField } from '../components/ui';
import { ChoiceChips, NotEnoughPlayers, PassPhoneCard, RoundBadge } from '../components/game';
import { lastLine, STORY_MIN_PLAYERS, storyAuthor, storyModule, type StoryConfig, type StoryState } from '../games/writing/story';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { getGameArt } from '../games/art';

const NAME = 'História Maluca';

export default function StoryScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(storyModule, players, 'historia-maluca');
  const { state } = match;

  if (players.length < STORY_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={STORY_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config onStart={match.start} />;

  const header = <AppHeader eyebrow="Escrita coletiva" title={NAME} art={getGameArt('historia-maluca')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel celebrationTitle="Uma história da galera!" subtitle={`${state.totalTurns} frases criadas juntos`} onPlayAgain={match.playAgain} onChangeSettings={match.reset}>
          <Reading state={state} />
        </FinalPanel>
      </GameScreen>
    );
  }
  if (state.phase === 'handoff') {
    const author = storyAuthor(state);
    return (
      <GameScreen center>
        <RoundBadge round={state.turn + 1} total={state.totalTurns} label="frases" />
        <PassPhoneCard playerName={author} instruction="Você só vai ver a última frase. Continue a história!" actionLabel={`Sou ${author}, escrever`} onReady={() => match.dispatch({ type: 'READY' })} />
      </GameScreen>
    );
  }
  return (
    <GameScreen keyboard>
      {header}
      {state.phase === 'intro' ? (
        <>
          <Card style={styles.section}>
            <AppText variant="eyebrow">Começo da história</AppText>
            <AppText variant="title">{state.opener.text}</AppText>
          </Card>
          <AppText align="center">{`Cada um escreve uma frase vendo só a anterior. São ${state.totalTurns} frases no total.`}</AppText>
          <AppButton label="Começar rodada" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
          <NeutralSkipButton label="Trocar começo" available={Boolean(state.reserve?.length)} onPress={() => match.dispatch({ type: 'SKIP_CONTENT', id: state.opener.id })} />
        </>
      ) : null}
      {state.phase === 'write' ? <Write key={state.turn} state={state} onWrite={(text) => match.dispatch({ type: 'WRITE', text })} /> : null}
    </GameScreen>
  );
}

function Write({ state, onWrite }: { state: StoryState; onWrite: (text: string) => void }) {
  const [text, setText] = useState('');
  const author = storyAuthor(state);
  return (
    <>
      <RoundBadge round={state.turn + 1} total={state.totalTurns} label="frases" />
      <Card style={styles.section}>
        <AppText variant="eyebrow">Frase anterior</AppText>
        <AppText variant="title">{lastLine(state)}</AppText>
      </Card>
      <Card style={styles.section}>
        <AppText variant="subtitle">{`${author}, continue`}</AppText>
        <AppText variant="caption">{state.turn + 1 === state.totalTurns ? "É a última! Feche com uma fala engraçada ou uma consequência inesperada." : "Pegue algo da frase anterior. O que alguém fez ou falou em seguida?"}</AppText>
        <TextField value={text} onChangeText={setText} placeholder="E então..." autoFocus multiline maxLength={200} style={styles.input} accessibilityLabel="Sua frase" />
        <AppButton label="Confirmar e esconder" icon="eye-off-outline" disabled={!text.trim()} onPress={() => onWrite(text)} />
      </Card>
    </>
  );
}

function Config({ onStart }: { onStart: (config: StoryConfig) => void }) {
  const [laps, setLaps] = useState(2);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('historia-maluca')} onBack={() => router.back()} />
      <ChoiceChips label="Voltas na roda (frases por pessoa)" options={[1, 2, 3] as const} value={laps as 1 | 2 | 3} onChange={setLaps} />
      <AppButton label="Começar partida" icon="play-outline" onPress={() => onStart({ laps })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  input: { minHeight: 96, paddingTop: spacing.sm, textAlignVertical: 'top' }
});

function Reading({ state }: { state: StoryState }) {
  const [index, setIndex] = useState(-1);
  const done = index >= state.lines.length;
  if (done) return (
    <Card style={styles.section}>
      <AppText variant="title">A história completa</AppText>
      <AppText variant="subtitle">{state.opener.text}</AppText>
      {state.lines.map((line, i) => (
        <AppText key={i}>{line.text} <AppText variant="caption">({line.author})</AppText></AppText>
      ))}
      <AppText>Qual frase fez vocês perderem a linha?</AppText>
    </Card>
  );
  const line = state.lines[index];
  return (
    <Card style={styles.section}>
      <AppText variant="eyebrow">{line ? line.author + " lê • " + (index + 1) + " de " + state.lines.length : "Leiam o começo em voz alta"}</AppText>
      <AppText variant="title">{line?.text ?? state.opener.text}</AppText>
      <AppButton label={state.lines[index + 1] ? "Continuar com " + state.lines[index + 1].author : "Ver a história completa"} onPress={() => setIndex(index + 1)} />
      {index < state.lines.length - 1 ? <AppButton label="Ler tudo de uma vez" variant="ghost" onPress={() => setIndex(state.lines.length)} /> : null}
    </Card>
  );
}
