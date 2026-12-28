import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, TextField } from './ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard } from './game';
import { useKeyboardReveal } from './KeyboardScroll';
import { EMOJI_GUESS_MIN_PLAYERS, emojiGuessRanking, guessPoints, STEAL_POINTS, stealersLeft, turnOf, type EmojiGuessAction, type EmojiGuessConfig, type EmojiGuessMode, type EmojiGuessState } from '../games/emoji-guess/state';
import { isRightTitle } from '../games/emoji-guess/answer';
import { isInUnit, type GameModule } from '../games/engine/types';
import { teamName } from '../games/engine/teams';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { useOnlineSeat } from '../online/match/OnlineMatchContext';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type EmojiGuessScreenProps = {
  topics?: string[];
  name: string;
  gameId: 'imagem-misteriosa' | 'complete-a-musica';
  eyebrow: string;
  icon: IconName;
  art?: ImageSourcePropType;
  module: GameModule<EmojiGuessState, EmojiGuessAction, EmojiGuessConfig>;
  /** What is being guessed, e.g. "o filme", "a música". */
  target: string;
  rulesText: string;
  /** Back action for the headers (default: leave the screen). */
  onBack?: () => void;
};

/** Full screen for an emoji guessing game: setup (solo/duplas/trios), turns, hints, steals and final ranking. */
export function EmojiGuessScreen(props: EmojiGuessScreenProps) {
  const players = useGamePlayers();
  const match = useLocalMatch(props.module, players, props.gameId);
  const { state } = match;

  if (players.length < EMOJI_GUESS_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={props.name} minPlayers={EMOJI_GUESS_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config {...props} players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow={props.eyebrow} title={props.name} icon={props.icon} art={props.art} onBack={props.onBack ?? (() => router.back())} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={emojiGuessRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  return (
    <GameScreen keyboard>
      {header}
      <RoundBadge round={state.index + 1} total={state.items.length} label={`Vez de ${turnOf(state)}`} />
      {state.phase === 'guess' ? <Guess key={state.index} state={state} target={props.target} dispatch={match.dispatch} /> : null}
      {state.phase === 'steal' && state.config.mode === 'typed' ? <TypedSteal key={state.index} state={state} target={props.target} dispatch={match.dispatch} /> : null}
      {state.phase === 'steal' && state.config.mode !== 'typed' ? <Steal state={state} target={props.target} dispatch={match.dispatch} /> : null}
      {state.phase === 'answer' ? <Answer state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function EmojiCard({ state }: { state: EmojiGuessState }) {
  const item = state.items[state.index];
  return (
    <Card style={styles.emojiCard}>
      {item.opening ? <Chip label={item.opening} selected /> : null}
      <AppText style={styles.emoji} align="center">
        {item.emoji}
      </AppText>
      {item.hints.slice(0, state.hintsShown).map((hint) => (
        <AppText key={hint} variant="subtitle" align="center">
          {`Dica: ${hint}`}
        </AppText>
      ))}
    </Card>
  );
}

/** Field + button. The app says right away whether the guess is wrong; a right one moves to the answer. */
function GuessField({ state, player, label, autoFocus, dispatch }: { state: EmojiGuessState; player: string; label: string; autoFocus?: boolean; dispatch: (action: EmojiGuessAction) => void }) {
  const [text, setText] = useState('');
  const mine = (state.wrong ?? []).filter((guess) => guess.player === player);
  const last = mine[mine.length - 1];
  const reveal = useKeyboardReveal();
  // Cleared only after the guess was registered, so online nothing typed is lost if it has to be sent again.
  // The "Errou!" line pushes the field down, so it asks to be shown above the keyboard again.
  useEffect(() => {
    if (mine.length === 0) return;
    setText('');
    reveal?.();
  }, [mine.length, reveal]);
  const send = () => {
    if (!text.trim()) return;
    if (isRightTitle(state.items[state.index], text)) void hapticSuccess();
    else void playSoundEffect('wrong');
    dispatch({ type: 'GUESS', text, player });
  };
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{label}</AppText>
      {last ? <AppText tone="danger">{`Errou! Não é "${last.text}". Tente de novo.`}</AppText> : null}
      {/* Side by side, so the button is always visible above the keyboard together with the field. */}
      <View style={styles.guessRow}>
        <TextField
          value={text}
          onChangeText={setText}
          placeholder="Digite seu chute"
          accessibilityLabel="Seu chute"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={60}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={send}
          autoFocus={autoFocus}
          style={styles.guessInput}
        />
        <AppButton label="Chutar" disabled={!text.trim()} onPress={send} />
      </View>
      <AppText variant="caption">Acento, maiúscula, pontuação e erro pequeno de digitação não contam.</AppText>
    </Card>
  );
}

function WrongGuesses({ state }: { state: EmojiGuessState }) {
  const wrong = state.wrong ?? [];
  if (wrong.length === 0) return null;
  return (
    <Card style={styles.section}>
      <AppText variant="caption">Chutes errados</AppText>
      <View style={styles.chips}>
        {wrong.map((guess, index) => (
          <Chip key={index} label={`${guess.player}: ${guess.text}`} icon="close-outline" />
        ))}
      </View>
    </Card>
  );
}

function Guess({ state, target, dispatch }: { state: EmojiGuessState; target: string; dispatch: (action: EmojiGuessAction) => void }) {
  const seat = useOnlineSeat();
  const player = turnOf(state);
  const item = state.items[state.index];
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('timeUp');
    dispatch({ type: 'MISS' });
  });
  if (state.startedAt === undefined) {
    return (
      <HighlightCard label="Agora é a vez de" value={player}>
        <AppText align="center">{`Vejam os emojis e adivinhem ${target}. Quanto menos dicas, mais pontos.`}</AppText>
        <AppButton
          label="Mostrar emojis"
          icon="eye-outline"
          onPress={() => {
            void playSoundEffect('start');
            dispatch({ type: 'BEGIN', now: Date.now() });
          }}
        />
      </HighlightCard>
    );
  }
  const points = guessPoints(state.hintsShown);
  const canHint = state.hintsShown < item.hints.length;
  const typed = state.config.mode === 'typed';
  // Online, only the phones of whoever has the turn type; the others watch.
  const myTurn = !seat || isInUnit(player, seat.myName);
  return (
    <>
      {state.endsAt ? <CountdownBar secondsLeft={left} total={state.config.seconds} endsAt={state.endsAt} /> : null}
      <EmojiCard state={state} />
      {typed && myTurn ? <GuessField state={state} player={player} label={`${player}, qual é ${target}? (vale ${points})`} dispatch={dispatch} /> : null}
      {typed && !myTurn ? <AppText align="center" variant="subtitle">{`${player} está digitando o chute.`}</AppText> : null}
      {!typed ? (
        <>
          <AppText align="center" variant="caption">{`${player} responde em voz alta. O grupo confere.`}</AppText>
          <AppButton
            label={`Acertou! (+${points})`}
            icon="checkmark-circle-outline"
            onPress={() => {
              void hapticSuccess();
              dispatch({ type: 'RIGHT' });
            }}
          />
        </>
      ) : null}
      <View style={styles.row}>
        {!typed || myTurn ? (
          <AppButton
            label={canHint ? `Dica (passa a valer ${guessPoints(state.hintsShown + 1)})` : 'Sem mais dicas'}
            icon="bulb-outline"
            variant="secondary"
            disabled={!canHint}
            onPress={() => {
              void hapticTap();
              dispatch({ type: 'HINT' });
            }}
            style={styles.flex}
          />
        ) : null}
        <AppButton label={typed ? 'Passar a vez' : 'Errou / passou'} icon="close-circle-outline" variant="ghost" onPress={() => dispatch({ type: 'MISS' })} style={styles.flex} />
      </View>
      {typed ? <WrongGuesses state={state} /> : null}
    </>
  );
}

function Steal({ state, target, dispatch }: { state: EmojiGuessState; target: string; dispatch: (action: EmojiGuessAction) => void }) {
  const owner = turnOf(state);
  const others = state.players.filter((player) => player !== owner);
  return (
    <>
      <EmojiCard state={state} />
      <Card style={styles.section}>
        <AppText variant="subtitle">{`Alguém rouba? (+${STEAL_POINTS})`}</AppText>
        <AppText variant="caption">{`Quem souber ${target} fala agora. Toque em quem acertou primeiro.`}</AppText>
        <View style={styles.chips}>
          {others.map((player) => (
            <Chip
              key={player}
              label={player}
              icon="flash-outline"
              onPress={() => {
                void hapticSuccess();
                dispatch({ type: 'STEAL', player });
              }}
            />
          ))}
        </View>
        <AppButton label="Ninguém acertou" icon="close-outline" variant="secondary" onPress={() => dispatch({ type: 'STEAL' })} />
      </Card>
    </>
  );
}

/** Steal in typed mode: each rival has one try. One phone: tap who is trying. Online: each on their own phone. */
function TypedSteal({ state, target, dispatch }: { state: EmojiGuessState; target: string; dispatch: (action: EmojiGuessAction) => void }) {
  const seat = useOnlineSeat();
  const [picked, setPicked] = useState<string>();
  const left = stealersLeft(state);
  const owner = turnOf(state);
  const lastTry = (state.wrong ?? []).filter((guess) => guess.player !== owner).pop();
  const isOwner = seat ? isInUnit(owner, seat.myName) : false;
  const player = seat ? left.find((unit) => isInUnit(unit, seat.myName)) : left.find((unit) => unit === picked);
  return (
    <>
      <EmojiCard state={state} />
      {seat ? null : (
        <Card style={styles.section}>
          <AppText variant="subtitle">{`Alguém rouba? (+${STEAL_POINTS})`}</AppText>
          <AppText variant="caption">{`Quem souber ${target} toca no próprio nome e digita. Cada um tem um chute.`}</AppText>
          <View style={styles.chips}>
            {left.map((unit) => (
              <Chip key={unit} label={unit} icon="flash-outline" selected={unit === player} onPress={() => setPicked(unit)} />
            ))}
          </View>
        </Card>
      )}
      {lastTry ? <AppText tone="danger" align="center">{`${lastTry.player} errou! Não é "${lastTry.text}".`}</AppText> : null}
      {player ? <GuessField key={player} state={state} player={player} label={`${player}, qual é ${target}? Um chute só! (+${STEAL_POINTS})`} autoFocus={!seat} dispatch={dispatch} /> : null}
      {seat && !player ? <AppText align="center" variant="subtitle">{isOwner ? 'Agora os outros podem roubar.' : 'Você já deu o seu chute. Aguarde os outros.'}</AppText> : null}
      <AppButton label="Ninguém sabe, mostrar resposta" icon="close-outline" variant="secondary" onPress={() => dispatch({ type: 'STEAL' })} />
      <WrongGuesses state={state} />
    </>
  );
}

function Answer({ state, onNext }: { state: EmojiGuessState; onNext: () => void }) {
  const item = state.items[state.index];
  useEffect(() => {
    void playSoundEffect(state.outcome === 'missed' ? 'wrong' : 'correct');
  }, [state.index, state.outcome]);
  const isLast = state.index + 1 >= state.items.length;
  const result = state.outcome === 'right' ? `${state.scorer} acertou: +${state.gained}` : state.outcome === 'stolen' ? `${state.scorer} roubou: +${state.gained}` : 'Ninguém acertou';
  return (
    <>
      <HighlightCard label={item.emoji} value={item.answer} tone={state.outcome === 'missed' ? 'default' : 'success'}>
        {item.detail ? <AppText align="center">{item.detail}</AppText> : null}
        <AppText variant="subtitle" align="center">
          {result}
        </AppText>
      </HighlightCard>
      <Scoreboard rows={emojiGuessRanking(state)} gained={state.scorer ? { [state.scorer]: state.gained } : {}} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima vez'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ topics, name, icon, art, rulesText, onBack, players, onStart }: EmojiGuessScreenProps & { players: readonly string[]; onStart: (config: EmojiGuessConfig, units?: string[]) => void }) {
  const [turnsEach, setTurns] = useState(3);
  const [filters, setFilters] = useState<string[]>([]);
  const available = topics?.filter(t => !filters.length || filters.includes(t)).length;
  const [seconds, setSeconds] = useState(45);
  const [mode, setMode] = useState<EmojiGuessMode>('typed');
  const pairs = usePairs(players, 'solo', { trios: true });
  const perPlayer = Math.min(turnsEach, Math.floor((available ?? Infinity) / (pairs.activeTeams?.length ?? players.length)));
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={name} icon={icon} art={art} onBack={onBack ?? (() => router.back())} />
      <AppText align="center">{rulesText}</AppText>
      <ChoiceChips
        label="Como responder?"
        options={['typed', 'spoken'] as const}
        value={mode}
        onChange={setMode}
        format={(value) => (value === 'typed' ? 'Digitando (o app confere)' : 'Falando (o grupo confere)')}
      />
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        canTrio={pairs.canTrio}
        hint="A vez passa de grupo em grupo. O grupo da vez combina a resposta e os pontos vão para o grupo."
      />
      {topics ? <Card>
        <AppText variant="subtitle">Escolha um ou mais temas</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Todos" selected={!filters.length} onPress={() => setFilters([])} />
          {[...new Set(topics)].map(topic => <Chip key={topic} label={topic.replace('Gênero: ', '') + ' (' + topics.filter(t => t === topic).length + ')'} selected={filters.includes(topic)} onPress={() => setFilters(prev => prev.includes(topic) ? prev.filter(t => t !== topic) : [...prev, topic])} />)}
        </View>
        <AppText variant="caption">{perPlayer ? perPlayer + ' vez(es) por jogador ou equipe, sem repetir.' : 'Marque mais temas para todo mundo jogar.'}</AppText>
      </Card> : null}
      <ChoiceChips label="Vezes para cada um" options={[2, 3, 5] as const} value={turnsEach as 2 | 3 | 5} onChange={setTurns} />
      <ChoiceChips label="Tempo por vez" options={[0, 30, 45, 60] as const} value={seconds as 0 | 30 | 45 | 60} onChange={setSeconds} format={(value) => (value === 0 ? 'Sem tempo' : `${value} s`)} />
      <AppButton label="Começar partida" icon="play-outline" disabled={!perPlayer} onPress={() => onStart({ filters, turnsEach: perPlayer, seconds, mode }, pairs.activeTeams?.map(teamName))} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  guessRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  guessInput: { flex: 1, minWidth: 0 },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  emojiCard: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.lg },
  emoji: { fontSize: 56, lineHeight: 72 }
});
