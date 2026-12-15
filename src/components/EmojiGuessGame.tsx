import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard } from './ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, PairsPicker, RoundBadge, Scoreboard } from './game';
import { EMOJI_GUESS_MIN_PLAYERS, emojiGuessRanking, guessPoints, STEAL_POINTS, turnOf, type EmojiGuessAction, type EmojiGuessConfig, type EmojiGuessState } from '../games/emoji-guess/state';
import type { GameModule } from '../games/engine/types';
import { teamName } from '../games/engine/teams';
import { parsePlayersParam } from '../games/players';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type EmojiGuessScreenProps = {
  name: string;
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
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(props.module, players);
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
    <GameScreen>
      {header}
      <RoundBadge round={state.index + 1} total={state.items.length} label={`Vez de ${turnOf(state)}`} />
      {state.phase === 'guess' ? <Guess key={state.index} state={state} target={props.target} dispatch={match.dispatch} /> : null}
      {state.phase === 'steal' ? <Steal state={state} target={props.target} dispatch={match.dispatch} /> : null}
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

function Guess({ state, target, dispatch }: { state: EmojiGuessState; target: string; dispatch: (action: EmojiGuessAction) => void }) {
  const player = turnOf(state);
  const item = state.items[state.index];
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('error');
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
  return (
    <>
      {state.endsAt ? <CountdownBar secondsLeft={left} total={state.config.seconds} /> : null}
      <EmojiCard state={state} />
      <AppText align="center" variant="caption">{`${player} responde em voz alta. O grupo confere.`}</AppText>
      <AppButton
        label={`Acertou! (+${points})`}
        icon="checkmark-circle-outline"
        onPress={() => {
          void hapticSuccess();
          dispatch({ type: 'RIGHT' });
        }}
      />
      <View style={styles.row}>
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
        <AppButton label="Errou / passou" icon="close-circle-outline" variant="ghost" onPress={() => dispatch({ type: 'MISS' })} style={styles.flex} />
      </View>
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

function Answer({ state, onNext }: { state: EmojiGuessState; onNext: () => void }) {
  const item = state.items[state.index];
  useEffect(() => {
    void playSoundEffect(state.outcome === 'missed' ? 'roundEnd' : 'correct');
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

function Config({ name, icon, art, rulesText, onBack, players, onStart }: EmojiGuessScreenProps & { players: readonly string[]; onStart: (config: EmojiGuessConfig, units?: string[]) => void }) {
  const [turnsEach, setTurns] = useState(3);
  const [seconds, setSeconds] = useState(45);
  const pairs = usePairs(players, 'solo', { trios: true });
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={name} icon={icon} art={art} onBack={onBack ?? (() => router.back())} />
      <AppText align="center">{rulesText}</AppText>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        canTrio={pairs.canTrio}
        hint="A vez passa de grupo em grupo. O grupo da vez combina a resposta e os pontos vão para o grupo."
      />
      <ChoiceChips label="Vezes para cada um" options={[2, 3, 5] as const} value={turnsEach as 2 | 3 | 5} onChange={setTurns} />
      <ChoiceChips label="Tempo por vez" options={[0, 30, 45, 60] as const} value={seconds as 0 | 30 | 45 | 60} onChange={setSeconds} format={(value) => (value === 0 ? 'Sem tempo' : `${value} s`)} />
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ turnsEach, seconds }, pairs.activeTeams?.map(teamName))} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  emojiCard: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.lg },
  emoji: { fontSize: 56, lineHeight: 72 }
});
