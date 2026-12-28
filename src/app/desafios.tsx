import { NeutralSkipButton } from '../components/NeutralSkipButton';
import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, OptionButton } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PlayerChecklist, RoundBadge, PairsPicker } from '../components/game';
import { challengeCategories, type ChallengeCategoryId } from '../games/quiz/categories';
import { questionPool, answerText, currentQuestion, QUIZ_MIN_PLAYERS, quizModule, quizRanking, quizTypes, type QuizConfig, type QuizQuestion, type QuizState, type QuizType } from '../games/quiz/state';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { teamName } from '../games/engine/teams';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Quiz da Galera';
const MEMORIZE_SECONDS = 8;

export default function QuizScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(quizModule, players, 'desafios');
  const { state } = match;

  if (players.length < QUIZ_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={QUIZ_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow="Quiz em grupo" title={NAME} art={getGameArt('desafios')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={quizRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const question = currentQuestion(state);
  const category = challengeCategories.find((item) => item.id === question.category);
  const type = quizTypes.find((item) => item.id === question.type);
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.index + 1} total={state.questions.length} label={`${type?.name ?? ''} · ${category?.name ?? ''}`} />
      {state.phase === 'memorize' ? <Memorize key={question.id} question={question} onDone={() => match.dispatch({ type: 'MEMORIZED' })} /> : null}
      {state.phase === 'question' ? <Question key={question.id} state={state} question={question} onReveal={() => match.dispatch({ type: 'REVEAL' })} /> : null}
      {(state.phase === 'question' || state.phase === 'memorize') ? <NeutralSkipButton label="Pular pergunta" available={Boolean(state.reserve?.length)} onPress={() => match.dispatch({ type: 'SKIP_CONTENT', id: question.id })} /> : null}
      {state.phase === 'answer' ? <Answer state={state} question={question} onToggle={(player) => match.dispatch({ type: 'TOGGLE', player })} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function Memorize({ question, onDone }: { question: QuizQuestion; onDone: () => void }) {
  const endsAt = useMemo(() => Date.now() + MEMORIZE_SECONDS * 1000, []);
  const seconds = useCountdown(endsAt, onDone, { ticks: false });
  return (
    <>
      <AppText variant="title" align="center">
        Memorize!
      </AppText>
      <CountdownBar secondsLeft={seconds} total={MEMORIZE_SECONDS} endsAt={endsAt} />
      <ItemGrid items={question.memorize ?? []} />
      <AppButton label="Já decorei" icon="eye-off-outline" variant="secondary" onPress={onDone} />
    </>
  );
}

function ItemGrid({ items }: { items: string[] }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item} style={[styles.item, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <AppText variant="subtitle" align="center">
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function OptionList({ question, reveal }: { question: QuizQuestion; reveal: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.options}>
      {question.options.map((option, index) => {
        const right = reveal && index === question.answer;
        const dim = reveal && !right;
        return (
          <View
            key={option}
            accessibilityLabel={right ? `${option}, resposta certa` : option}
            style={[styles.option, { borderColor: right ? colors.success : colors.border, backgroundColor: right ? colors.successSoft : colors.surface, opacity: dim ? 0.55 : 1 }]}
          >
            <View style={[styles.letter, { backgroundColor: right ? colors.success : colors.accentSoft }]}>
              {right ? <Ionicons name="checkmark" size={18} color={colors.onAccent} /> : <AppText variant="caption" tone="accent" style={styles.letterText}>{String.fromCharCode(65 + index)}</AppText>}
            </View>
            <AppText variant="subtitle" style={styles.flex}>
              {option}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

function Question({ state, question, onReveal }: { state: QuizState; question: QuizQuestion; onReveal: () => void }) {
  const seconds = state.config.seconds;
  const endsAt = useMemo(() => (seconds > 0 ? Date.now() + seconds * 1000 : undefined), [seconds]);
  const left = useCountdown(endsAt, () => {
    void playSoundEffect('timeUp');
    onReveal();
  });
  return (
    <>
      {endsAt ? <CountdownBar secondsLeft={left} total={seconds} endsAt={endsAt} /> : null}
      <Card style={styles.prompt}>
        <AppText variant="title" align="center">
          {question.prompt}
        </AppText>
      </Card>
      {question.type === 'missing' ? (
        <>
          <AppText align="center">Estes ficaram. Qual item sumiu?</AppText>
          <ItemGrid items={question.options} />
        </>
      ) : (
        <OptionList question={question} reveal={false} />
      )}
      <AppText align="center" variant="caption">
        Todo mundo responde em voz alta (ou anota). Depois revele.
      </AppText>
      <AppButton label="Revelar resposta" icon="eye-outline" onPress={onReveal} />
    </>
  );
}

function Answer({ state, question, onToggle, onNext }: { state: QuizState; question: QuizQuestion; onToggle: (player: string) => void; onNext: () => void }) {
  useEffect(() => {
    void playSoundEffect('reveal');
  }, [question.id]);
  const isLast = state.index + 1 >= state.questions.length;
  return (
    <>
      <Card style={styles.prompt}>
        <AppText variant="eyebrow" align="center">
          Resposta
        </AppText>
        <AppText variant="title" align="center" tone="success">
          {answerText(question)}
        </AppText>
        {question.explanation ? <AppText align="center">{question.explanation}</AppText> : null}
      </Card>
      {question.type !== 'missing' && question.type !== 'tf' ? <OptionList question={question} reveal /> : null}
      <PlayerChecklist
        title="Quem acertou? (+1)"
        players={state.players}
        selected={state.correct}
        onToggle={(player) => {
          void hapticTap();
          onToggle(player);
        }}
      />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima pergunta'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: QuizConfig, units?: string[]) => void }) {
  const pairs = usePairs(players);
  const params = useLocalSearchParams();
  const initialCategory = typeof params.category === 'string' ? (params.category as ChallengeCategoryId) : undefined;
  const [types, setTypes] = useState<QuizType[]>(quizTypes.map((type) => type.id));
  const [categories, setCategories] = useState<ChallengeCategoryId[]>(initialCategory ? [initialCategory] : []);
  const available = questionPool({ types, categories }, () => 0.5).length;
  const [rounds, setRounds] = useState(15);
  const [seconds, setSeconds] = useState(0);

  const toggleType = (id: QuizType) => setTypes((current) => (current.includes(id) ? (current.length === 1 ? current : current.filter((item) => item !== id)) : [...current, id]));
  const toggleCategory = (id: ChallengeCategoryId) => setCategories((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('desafios')} onBack={() => router.back()} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        <AppText variant="caption">Nenhuma marcada = todas misturadas.</AppText>
        <View style={styles.chips}>
          <Chip label="Todas" selected={categories.length === 0} onPress={() => setCategories([])} />
          {challengeCategories.map((category) => (
            <Chip key={category.id} label={category.name} selected={categories.includes(category.id)} onPress={() => toggleCategory(category.id)} />
          ))}
        </View>
      </Card>
      <Card style={styles.section}>
        <AppText variant="subtitle">Tipos de pergunta</AppText>
        {quizTypes.map((type) => (
          <OptionButton key={type.id} label={type.name} description={type.description} selected={types.includes(type.id)} onPress={() => toggleType(type.id)} />
        ))}
      </Card>
      <ChoiceChips label="Perguntas" options={[10, 15, 20, 30] as const} value={rounds as 10 | 15 | 20 | 30} onChange={setRounds} />
      <ChoiceChips label="Tempo por pergunta" options={[0, 10, 20, 30] as const} value={seconds as 0 | 10 | 20 | 30} onChange={setSeconds} format={(value) => (value === 0 ? 'Sem tempo' : `${value} s`)} />
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Cada dupla combina a resposta antes da revelação. Acertou: +1 para a dupla."
      />
      <AppText align="center">{available ? Math.min(rounds, available) + " rodadas nesta seleção" : "Esse tema não tem esse tipo de pergunta. Marque outro tipo."}</AppText>
      <AppButton disabled={!available} label="Começar partida" icon="play-outline" onPress={() => onStart({ types, categories, rounds, seconds }, pairs.activeTeams?.map(teamName))} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  prompt: { gap: spacing.xs, paddingVertical: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  item: { minWidth: '30%', flexGrow: 1, borderWidth: 1, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center' },
  options: { gap: spacing.xs },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, padding: spacing.sm, minHeight: 56 },
  letter: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontFamily: fonts.display }
});
