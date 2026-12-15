import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, TextField } from '../components/ui';
import { ChoiceChips, NotEnoughPlayers, PassPhoneCard, RoundBadge } from '../components/game';
import { lastLine, STORY_MIN_PLAYERS, storyAuthor, storyModule, type StoryConfig, type StoryState } from '../games/writing/story';
import { parsePlayersParam } from '../games/players';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { getGameArt } from '../games/art';

const NAME = 'História Maluca';

export default function StoryScreen() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(storyModule, players);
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
        <AppText variant="title" align="center">
          A história completa
        </AppText>
        <AppText align="center">Alguém lê em voz alta. Depois decidam qual foi a melhor frase.</AppText>
        <Card style={styles.section}>
          <AppText variant="subtitle">{state.opener.text}</AppText>
          {state.lines.map((line, index) => (
            <AppText key={index} variant="subtitle">
              {line.text}
              <AppText variant="caption">{`  (${line.author})`}</AppText>
            </AppText>
          ))}
        </Card>
        <AppButton
          label="Nova história"
          icon="refresh-outline"
          onPress={() => {
            void playSoundEffect('start');
            match.playAgain();
          }}
        />
        <AppButton label="Mudar configuração" icon="options-outline" variant="secondary" onPress={match.reset} />
        <AppButton label="Sair" icon="exit-outline" variant="ghost" onPress={() => router.back()} />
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
          <AppButton label="Começar" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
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
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ laps })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  input: { minHeight: 96, paddingTop: spacing.sm, textAlignVertical: 'top' }
});
