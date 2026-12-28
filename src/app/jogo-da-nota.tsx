import { NeutralSkipButton } from '../components/NeutralSkipButton';
import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, PassPhoneCard, ResultBars, RoundBadge, Scoreboard, PairsPicker } from '../components/game';
import { ratingCategories, type RatingCategoryId } from '../games/rating/content';
import { currentGrader, RATING_MIN_PLAYERS, ratingModule, ratingRanking, roundTarget, type RatingConfig, type RatingMode, type RatingState } from '../games/rating/state';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { findTeam, PAIRS_MIN_PLAYERS, teamName } from '../games/engine/teams';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Sintonia da Galera';

export default function RatingScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(ratingModule, players, 'jogo-da-nota');
  const { state } = match;

  if (players.length < RATING_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={RATING_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const target = roundTarget(state);
  const pairsMode = state.config.mode === 'dupla';
  const header = <AppHeader eyebrow={state.config.mode === 'amigo' ? 'Adivinhe a nota do amigo' : pairsMode ? 'Sintonia da dupla' : 'Média do grupo'} title={NAME} art={getGameArt('jogo-da-nota')} onBack={() => router.back()} />;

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
    const instruction = target && grader !== target ? `Tente adivinhar a nota que ${target} deu.` : pairsMode ? 'Dê sua nota em segredo. Tente pensar igual à sua dupla.' : 'Dê sua nota em segredo.';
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
            {target
              ? `${target} dá a nota primeiro, em segredo. Depois os outros tentam adivinhar.`
              : pairsMode
                ? 'Cada um dá uma nota de 0 a 10 em segredo. Dupla que der a mesma nota ganha 3 pontos, 1 de diferença ganha 1.'
                : 'Cada um dá uma nota de 0 a 10 em segredo. Ganha ponto quem ficar perto da média.'}
          </AppText>
          <AppButton label="Começar rodada" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
          <NeutralSkipButton label="Pular tema" available={Boolean(state.reserve?.length)} onPress={() => match.dispatch({ type: 'SKIP_CONTENT', id: topic.id })} />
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
    void playSoundEffect('reveal');
  }, [state.round]);
  if (!result) return null;
  const isLast = state.round + 1 >= state.topics.length;
  const rows = [...state.players]
    .sort((a, b) => (result.grades[b] ?? 0) - (result.grades[a] ?? 0))
    .map((player) => ({
      id: player,
      label: player === result.target ? `${player} (nota real)` : player,
      value: result.grades[player] ?? 0,
      highlight: player === result.target || Boolean(result.gained[player]) || Boolean(state.config.teams && result.gained[teamName(findTeam(state.config.teams, player) ?? [])])
    }));
  return (
    <>
      <HighlightCard label={result.target ? `A nota de ${result.target}` : 'Média do grupo'} value={String(result.target ? result.grades[result.target] : result.average)} tone="accent" />
      <Card style={styles.section}>
        <AppText variant="subtitle">Notas</AppText>
        <ResultBars rows={rows} unit="ponto" unitPlural="pontos" />
      </Card>
      <Scoreboard rows={ratingRanking(state)} gained={result.gained} />
      <AppText align="center">{result.target ? 'Quem chegou mais perto? Conta como descobriu!' :
        Math.max(...Object.values(result.grades)) === Math.min(...Object.values(result.grades)) ? 'Todo mundo na mesma nota! Foi pelo mesmo motivo?' :
        'Quem deu a maior e a menor nota topa contar o motivo?'}</AppText>
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima rodada'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: RatingConfig) => void }) {
  const [mode, setMode] = useState<RatingMode>('media');
  const pairs = usePairs(players, 'duplas');
  const [rounds, setRounds] = useState(8);
  const [categories, setCategories] = useState<RatingCategoryId[]>(ratingCategories.map((category) => category.id));
  const toggle = (id: RatingCategoryId) =>
    setCategories((current) => (current.includes(id) ? (current.length === 1 ? current : current.filter((item) => item !== id)) : [...current, id]));

  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('jogo-da-nota')} onBack={() => router.back()} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Modo</AppText>
        <OptionButton label="Média do grupo" description="Todos dão nota em segredo. Ponto para quem ficar perto da média." icon="people-outline" selected={mode === 'media'} onPress={() => setMode('media')} />
        <OptionButton label="Adivinhe a nota do amigo" description="Um jogador dá a nota, os outros tentam acertar. Exato vale 3, perto vale 1." icon="person-outline" selected={mode === 'amigo'} onPress={() => setMode('amigo')} />
        {pairs.canPair ? (
          <OptionButton label="Sintonia da dupla" description="Todos dão nota em segredo. Dupla com a mesma nota ganha 3, com 1 de diferença ganha 1." icon="people-circle-outline" selected={mode === 'dupla'} onPress={() => setMode('dupla')} />
        ) : (
          <AppText variant="caption">{`Sintonia da dupla a partir de ${PAIRS_MIN_PLAYERS} jogadores.`}</AppText>
        )}
      </Card>
      {mode === 'dupla' && pairs.canPair ? <PairsPicker fixed mode="duplas" onModeChange={() => undefined} teams={pairs.teams} onShuffle={pairs.shuffle} canPair /> : null}
      <ChoiceChips label="Rodadas" options={[5, 8, 12, 16] as const} value={rounds as 5 | 8 | 12 | 16} onChange={setRounds} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        {ratingCategories.map((category) => (
          <OptionButton key={category.id} label={category.name} description={category.description} selected={categories.includes(category.id)} onPress={() => toggle(category.id)} />
        ))}
      </Card>
      <AppButton label="Começar partida" icon="play-outline" onPress={() => onStart({ mode, rounds, categories, teams: mode === 'dupla' ? pairs.teams : undefined })} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  grade: { width: 60, height: 60, borderRadius: radii.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }
});
