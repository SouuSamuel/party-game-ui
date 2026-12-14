import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, PassPhoneCard, ResultBars, RoundBadge, Scoreboard } from '../components/game';
import { ratingCategories, type RatingCategoryId } from '../games/rating/content';
import { currentGrader, RATING_MIN_PLAYERS, ratingModule, ratingRanking, roundTarget, type RatingConfig, type RatingMode, type RatingState } from '../games/rating/state';
import { parsePlayersParam } from '../games/players';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';

const NAME = 'Jogo da Nota';

export default function RatingScreen() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(ratingModule, players);
  const { state } = match;

  if (players.length < RATING_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={RATING_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config onStart={match.start} />;

  const target = roundTarget(state);
  const header = <AppHeader eyebrow={state.config.mode === 'amigo' ? 'Adivinhe a nota do amigo' : 'Média do grupo'} title={NAME} icon="star-half-outline" onBack={() => router.back()} />;

  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={ratingRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  if (state.phase === 'handoff') {
    const grader = currentGrader(state);
    const instruction = target && grader !== target ? `Tente adivinhar a nota que ${target} deu.` : 'Dê sua nota em segredo.';
    return (
      <GameScreen center>
        <RoundBadge round={state.round + 1} total={state.topics.length} label={`Nota ${state.turn + 1} de ${state.order.length}`} />
        <PassPhoneCard playerName={grader} instruction={instruction} actionLabel={`Sou ${grader}, mostrar`} onReady={() => match.dispatch({ type: 'READY' })} />
      </GameScreen>
    );
  }

  const topic = state.topics[state.round];
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.round + 1} total={state.topics.length} label={ratingCategories.find((category) => category.id === topic.category)?.name} />
      <HighlightCard label={target ? `Que nota ${target} dá para` : 'Que nota você dá para'} value={topic.text} />
      {state.phase === 'intro' ? (
        <>
          <AppText align="center">
            {target ? `${target} dá a nota primeiro, em segredo. Depois os outros tentam adivinhar.` : 'Cada um dá uma nota de 0 a 10 em segredo. Ganha ponto quem ficar perto da média.'}
          </AppText>
          <AppButton label="Começar" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
        </>
      ) : null}
      {state.phase === 'rate' ? <GradePicker state={state} onGrade={(value) => match.dispatch({ type: 'GRADE', value })} /> : null}
      {state.phase === 'reveal' ? <Reveal state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function GradePicker({ state, onGrade }: { state: RatingState; onGrade: (value: number) => void }) {
  const { colors } = useAppTheme();
  const grader = currentGrader(state);
  const target = roundTarget(state);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{target && grader !== target ? `${grader}, qual nota ${target} deu?` : `${grader}, sua nota`}</AppText>
      <View style={styles.grid}>
        {Array.from({ length: 11 }, (_, value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`Nota ${value}`}
            onPress={() => {
              void hapticTap();
              onGrade(value);
            }}
            style={({ pressed }) => [styles.grade, { borderColor: colors.border, backgroundColor: pressed ? colors.accentSoft : colors.surface }]}
          >
            <AppText variant="title">{String(value)}</AppText>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function Reveal({ state, onNext }: { state: RatingState; onNext: () => void }) {
  const result = state.history[state.history.length - 1];
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('roundEnd');
  }, [state.round]);
  if (!result) return null;
  const isLast = state.round + 1 >= state.topics.length;
  const rows = [...state.players]
    .sort((a, b) => (result.grades[b] ?? 0) - (result.grades[a] ?? 0))
    .map((player) => ({
      id: player,
      label: player === result.target ? `${player} (nota real)` : player,
      value: result.grades[player] ?? 0,
      highlight: player === result.target || Boolean(result.gained[player])
    }));
  return (
    <>
      <HighlightCard label={result.target ? `A nota de ${result.target}` : 'Média do grupo'} value={String(result.target ? result.grades[result.target] : result.average)} tone="accent" />
      <Card style={styles.section}>
        <AppText variant="subtitle">Notas</AppText>
        <ResultBars rows={rows} unit="ponto" unitPlural="pontos" />
      </Card>
      <Scoreboard rows={ratingRanking(state)} gained={result.gained} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima rodada'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ onStart }: { onStart: (config: RatingConfig) => void }) {
  const [mode, setMode] = useState<RatingMode>('media');
  const [rounds, setRounds] = useState(8);
  const [categories, setCategories] = useState<RatingCategoryId[]>(ratingCategories.map((category) => category.id));
  const toggle = (id: RatingCategoryId) =>
    setCategories((current) => (current.includes(id) ? (current.length === 1 ? current : current.filter((item) => item !== id)) : [...current, id]));

  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} icon="star-half-outline" onBack={() => router.back()} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Modo</AppText>
        <OptionButton label="Média do grupo" description="Todos dão nota em segredo. Ponto para quem ficar perto da média." icon="people-outline" selected={mode === 'media'} onPress={() => setMode('media')} />
        <OptionButton label="Adivinhe a nota do amigo" description="Um jogador dá a nota, os outros tentam acertar. Exato vale 3, perto vale 1." icon="person-outline" selected={mode === 'amigo'} onPress={() => setMode('amigo')} />
      </Card>
      <ChoiceChips label="Rodadas" options={[5, 8, 12, 16] as const} value={rounds as 5 | 8 | 12 | 16} onChange={setRounds} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        {ratingCategories.map((category) => (
          <OptionButton key={category.id} label={category.name} description={category.description} selected={categories.includes(category.id)} onPress={() => toggle(category.id)} />
        ))}
      </Card>
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ mode, rounds, categories })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  grade: { width: 60, height: 60, borderRadius: radii.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }
});
