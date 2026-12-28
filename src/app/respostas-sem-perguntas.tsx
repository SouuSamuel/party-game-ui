import { NeutralSkipButton } from '../components/NeutralSkipButton';
import { useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, TextField } from '../components/ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, RoundBadge, Scoreboard } from '../components/game';
import {
  EARLY_PENALTY,
  HIDDEN_QUESTION_MIN_PLAYERS,
  currentValue,
  hiddenCount,
  hiddenQuestionModule,
  hiddenQuestionRanking,
  isLastRound,
  isRightGuess,
  splitWord,
  turnOf,
  type HiddenQuestionAction,
  type HiddenQuestionConfig,
  type HiddenQuestionMode,
  type HiddenQuestionState
} from '../games/hidden-question/state';
import { getGameArt } from '../games/art';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { useOnlineSeat } from '../online/match/OnlineMatchContext';
import { fonts, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';

const NAME = 'Respostas sem Perguntas';
type Dispatch = (action: HiddenQuestionAction) => void;

export default function HiddenQuestionScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(hiddenQuestionModule, players, 'respostas-sem-perguntas');
  const { state } = match;

  if (players.length < HIDDEN_QUESTION_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={HIDDEN_QUESTION_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={(config) => match.start(config)} />;

  const header = <AppHeader eyebrow="Descubra a pergunta" title={NAME} icon="help-circle-outline" art={getGameArt('respostas-sem-perguntas')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={hiddenQuestionRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const player = turnOf(state);
  return (
    <GameScreen keyboard>
      {header}
      <RoundBadge round={state.round + 1} total={state.items.length} label={state.phase === 'result' ? 'Fim da rodada' : `Vez de ${player}`} />
      {state.phase !== 'result' ? <ValueBar state={state} /> : null}
      <Board state={state} dispatch={match.dispatch} />
      {state.phase === 'open' ? <OpenStep state={state} dispatch={match.dispatch} /> : null}
      {state.phase === 'guess' ? <GuessStep key={`${state.items[state.round].id}-${state.wrong.length}`} state={state} dispatch={match.dispatch} /> : null}
      {(state.phase === 'open' || state.phase === 'guess') && !state.last && !state.wrong.length ? <NeutralSkipButton label="Pular pergunta" available={Boolean(state.reserve?.length)} onPress={() => match.dispatch({ type: 'SKIP_CONTENT', id: state.items[state.round].id })} /> : null}
      {state.phase === 'result' ? <Result state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
      {state.phase !== 'result' && state.wrong.length > 0 ? <WrongList state={state} /> : null}
    </GameScreen>
  );
}

function ValueBar({ state }: { state: HiddenQuestionState }) {
  const hidden = hiddenCount(state);
  const value = currentValue(state);
  return (
    <View style={styles.valueRow}>
      <Chip label={`${hidden} escondida${hidden === 1 ? '' : 's'}`} icon="eye-off-outline" />
      <Chip label={`Valendo ${value}`} icon="trophy-outline" selected />
      {isLastRound(state) ? <Chip label="Rodada final: vale o dobro" icon="flash-outline" /> : null}
    </View>
  );
}

/** The hidden question: one numbered slot per word, sized by the word, punctuation always visible. */
function Board({ state, dispatch }: { state: HiddenQuestionState; dispatch: Dispatch }) {
  const { colors } = useAppTheme();
  const item = state.items[state.round];
  const canOpen = state.phase === 'open';
  return (
    <Card style={styles.board}>
      {item.words.map((word, index) => {
        const { core, punctuation } = splitWord(word);
        const open = state.opened.includes(index);
        const width = Math.max(40, Math.min(150, core.length * 10 + 16));
        return (
          <View key={index} style={styles.wordWrap}>
            {open ? (
              <View style={[styles.slot, styles.slotOpen, { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
                <AppText style={styles.wordText}>{core}</AppText>
              </View>
            ) : (
              <Pressable
                disabled={!canOpen}
                accessibilityRole="button"
                accessibilityLabel={`Abrir palavra ${index + 1}`}
                onPress={() => {
                  void hapticTap();
                  void playSoundEffect('reveal');
                  dispatch({ type: 'OPEN', word: index });
                }}
                style={({ pressed }) => [
                  styles.slot,
                  { width, borderColor: canOpen ? colors.accent : colors.border, backgroundColor: pressed ? colors.accentSoft : colors.surfaceStrong }
                ]}
              >
                <AppText style={[styles.slotNumber, { color: canOpen ? colors.accent : colors.muted }]}>{index + 1}</AppText>
              </Pressable>
            )}
            {punctuation ? <AppText style={styles.punctuation}>{punctuation}</AppText> : null}
          </View>
        );
      })}
    </Card>
  );
}

function OpenStep({ state, dispatch }: { state: HiddenQuestionState; dispatch: Dispatch }) {
  const player = turnOf(state);
  const refused = state.config.mode === 'typed' && state.last && !state.last.right ? state.last : undefined;
  return (
    <>
      {refused?.text ? (
        <Card style={styles.section}>
          <AppText variant="caption">{`O app não aceitou "${refused.text}" de ${refused.player}. Se o grupo achar que estava certo:`}</AppText>
          <AppButton
            label={`Valeu! (+${refused.points} para ${refused.player})`}
            icon="checkmark-done-outline"
            variant="secondary"
            onPress={() => {
              void hapticSuccess();
              void playSoundEffect('correct');
              dispatch({ type: 'ACCEPT_LAST' });
            }}
          />
        </Card>
      ) : null}
      <AppText variant="subtitle" align="center">{`${player}, toque num número para abrir a palavra.`}</AppText>
      <AppText variant="caption" align="center">
        Depois de abrir, você chuta a resposta da pergunta escondida.
      </AppText>
      {state.config.earlyGuess ? (
        <AppButton
          label={`Chutar sem abrir (vale ${currentValue({ ...state, early: true })}, errar tira ${EARLY_PENALTY})`}
          icon="flash-outline"
          variant="secondary"
          onPress={() => dispatch({ type: 'EARLY' })}
        />
      ) : null}
      <AppButton label="Ninguém sabe, mostrar pergunta" icon="flag-outline" variant="ghost" onPress={() => dispatch({ type: 'GIVE_UP' })} />
    </>
  );
}

function GuessStep({ state, dispatch }: { state: HiddenQuestionState; dispatch: Dispatch }) {
  const player = turnOf(state);
  const value = currentValue(state);
  const cancel = state.early ? <AppButton label="Voltar e abrir uma palavra" icon="arrow-undo-outline" variant="ghost" onPress={() => dispatch({ type: 'CANCEL_EARLY' })} /> : null;
  if (state.config.mode === 'host') return <HostCheck state={state} player={player} value={value} dispatch={dispatch} cancel={cancel} />;
  return <TypedGuess state={state} player={player} value={value} dispatch={dispatch} cancel={cancel} />;
}

function HostCheck({ state, player, value, dispatch, cancel }: { state: HiddenQuestionState; player: string; value: number; dispatch: Dispatch; cancel: ReactNode }) {
  const seat = useOnlineSeat();
  const host = state.config.host ?? '';
  const item = state.items[state.round];
  const [peek, setPeek] = useState(false);
  const { colors } = useAppTheme();
  // Online, only the host's phone can see the answer. On one phone the host holds to peek.
  if (seat && seat.myName !== host) {
    return <AppText variant="subtitle" align="center">{`${player}, fale seu chute. ${host} confere.`}</AppText>;
  }
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle" align="center">{`${player}, fale seu chute em voz alta.`}</AppText>
      <Pressable
        onPressIn={() => setPeek(true)}
        onPressOut={() => setPeek(false)}
        accessibilityRole="button"
        style={[styles.peek, { borderColor: colors.border, backgroundColor: colors.surfaceStrong }]}
      >
        {peek ? (
          <>
            <AppText variant="caption" align="center">{item.words.join(' ')}</AppText>
            <AppText variant="title" align="center" tone="accent">
              {item.answer}
            </AppText>
          </>
        ) : (
          <AppText variant="caption" align="center">{`${host}: segure aqui para ver a resposta (só você)`}</AppText>
        )}
      </Pressable>
      <View style={styles.row}>
        <AppButton
          label={`Acertou (+${value})`}
          icon="checkmark-circle-outline"
          style={styles.flex}
          onPress={() => {
            void hapticSuccess();
            void playSoundEffect('correct');
            dispatch({ type: 'GUESS', right: true });
          }}
        />
        <AppButton
          label={state.early ? `Errou (-${EARLY_PENALTY})` : 'Errou'}
          icon="close-circle-outline"
          variant="secondary"
          style={styles.flex}
          onPress={() => {
            void playSoundEffect('wrong');
            dispatch({ type: 'GUESS', right: false });
          }}
        />
      </View>
      {cancel}
    </Card>
  );
}

function TypedGuess({ state, player, value, dispatch, cancel }: { state: HiddenQuestionState; player: string; value: number; dispatch: Dispatch; cancel: ReactNode }) {
  const [text, setText] = useState('');
  const send = () => {
    if (!text.trim()) return;
    const right = isRightGuess(state.items[state.round], text);
    if (right) void hapticSuccess();
    void playSoundEffect(right ? 'correct' : 'wrong');
    dispatch({ type: 'GUESS', text });
  };
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{`${player}, qual é a resposta? (vale ${value})`}</AppText>
      <TextField value={text} onChangeText={setText} placeholder="Digite seu chute" autoCapitalize="none" autoCorrect={false} returnKeyType="send" onSubmitEditing={send} autoFocus />
      <AppButton label="Chutar" icon="send-outline" disabled={!text.trim()} onPress={send} />
      <AppText variant="caption">Acento, maiúscula e erro pequeno de digitação não contam.</AppText>
      {cancel}
    </Card>
  );
}

function WrongList({ state }: { state: HiddenQuestionState }) {
  return (
    <Card style={styles.section}>
      <AppText variant="caption">Chutes errados</AppText>
      <View style={styles.valueRow}>
        {state.wrong.map((guess, index) => (
          <Chip key={index} label={guess.text ? `${guess.player}: ${guess.text}` : guess.player} icon="close-outline" />
        ))}
      </View>
    </Card>
  );
}

function Result({ state, onNext }: { state: HiddenQuestionState; onNext: () => void }) {
  const item = state.items[state.round];
  const isLast = state.round + 1 >= state.items.length;
  return (
    <>
      <HighlightCard label="Resposta" value={item.answer} tone={state.winner ? 'success' : 'default'}>
        <AppText variant="subtitle" align="center">
          {state.winner ? `${state.winner} acertou: +${state.gained}` : 'Ninguém acertou'}
        </AppText>
      </HighlightCard>
      <Scoreboard rows={hiddenQuestionRanking(state)} gained={state.winner ? { [state.winner]: state.gained } : {}} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima pergunta'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: HiddenQuestionConfig) => void }) {
  const [mode, setMode] = useState<HiddenQuestionMode>('typed');
  const [host, setHost] = useState(players[0]);
  const [rotations, setRotations] = useState(2);
  const [tricks, setTricks] = useState("Desativadas");
  const [earlyGuess, setEarlyGuess] = useState<'sim' | 'nao'>('nao');
  const playing = mode === 'host' ? players.filter((player) => player !== host).length : players.length;
  const enough = playing >= HIDDEN_QUESTION_MIN_PLAYERS;
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} icon="help-circle-outline" art={getGameArt('respostas-sem-perguntas')} onBack={() => router.back()} />
      <AppText align="center">
        Uma pergunta escondida palavra por palavra. Na sua vez, abra uma palavra e chute a resposta. Quanto menos palavras abertas, mais pontos.
      </AppText>
      <ChoiceChips
        label="Quem confere o chute?"
        options={['typed', 'host'] as const}
        value={mode}
        onChange={setMode}
        format={(value) => (value === 'host' ? 'Com apresentador (falado)' : 'Sem apresentador (digitado)')}
      />
      {mode === 'host' ? (
        <Card style={styles.section}>
          <AppText variant="subtitle">Apresentador</AppText>
          <AppText variant="caption">Vê a resposta, confere os chutes falados e não joga.</AppText>
          <View style={styles.valueRow}>
            {players.map((player) => (
              <Chip key={player} label={player} selected={player === host} onPress={() => setHost(player)} />
            ))}
          </View>
        </Card>
      ) : null}
      <ChoiceChips label="Pegadinhas" options={["Desativadas", "Ativadas"]} value={tricks} onChange={setTricks} />
      <AppText variant="caption">De 1 a 5 pontos pela proporção escondida. Chutar antes de abrir vale mais 1. A última rodada vale o dobro.</AppText>
      <ChoiceChips label="Voltas (cada um começa uma rodada por volta)" options={[1, 2, 3] as const} value={rotations as 1 | 2 | 3} onChange={setRotations} format={(value) => `${value} ${value === 1 ? 'volta' : 'voltas'}`} />
      <ChoiceChips
        label="Chute sem abrir palavra"
        options={['nao', 'sim'] as const}
        value={earlyGuess}
        onChange={setEarlyGuess}
        format={(value) => (value === 'sim' ? `Pode (errar tira ${EARLY_PENALTY})` : 'Não pode')}
      />
      {!enough ? <AppText tone="danger" align="center">{`Precisa de pelo menos ${HIDDEN_QUESTION_MIN_PLAYERS} jogadores além do apresentador.`}</AppText> : null}
      <AppButton
        label="Começar partida"
        icon="play-outline"
        disabled={!enough}
        onPress={() => {
          void playSoundEffect('start');
          onStart({ tricks: tricks === "Ativadas", proportional: true, mode, host: mode === 'host' ? host : undefined, rotations, earlyGuess: earlyGuess === 'sim' });
        }}
      />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  valueRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  board: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', paddingVertical: spacing.md },
  wordWrap: { flexDirection: 'row', alignItems: 'flex-end' },
  slot: { height: 38, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  slotOpen: { minWidth: 40 },
  slotNumber: { fontFamily: fonts.display, fontSize: 15 },
  wordText: { fontFamily: fonts.semibold, fontSize: 15 },
  punctuation: { fontFamily: fonts.bold, fontSize: 18, marginLeft: 1 },
  peek: { borderWidth: 1, borderRadius: 14, padding: spacing.md, minHeight: 80, justifyContent: 'center', gap: spacing.xs }
});
