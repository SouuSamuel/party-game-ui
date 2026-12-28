import { SimilarGames } from './SimilarGames';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppText, Card, Chip } from './ui';
import { router } from 'expo-router';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess } from '../utils/haptics';
import type { RankingRow } from '../games/engine/scoreboard';
import { isInUnit } from '../games/engine/types';
import { useOnlineSeat, useOnlineMatch } from '../online/match/OnlineMatchContext';
import { PAIRS_MIN_PLAYERS, teamName, type PlayMode } from '../games/engine/teams';
import { useUrgentPulse } from './ui';
import { Confetti, requestFlipIn, useCountUp, useFlipOut } from './motion';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { gameRegistry } from '../games/registry';
import { durations, previousOrder, timeRatio } from '../utils/motion';

/**
 * Shared game pieces (pass the phone, round badge, result bars, scoreboard, podium).
 * Built only on theme tokens so they work in every theme. Use them in new games
 * instead of rebuilding these screens.
 */

/** "Hand the phone to X" screen used whenever a game needs a private moment. */
export function PassPhoneCard({ playerName, instruction, actionLabel = 'Sou eu, mostrar', onReady }: { playerName: string; instruction?: string; actionLabel?: string; onReady: () => void }) {
  const { colors } = useAppTheme();
  const seat = useOnlineSeat();
  const mine = Boolean(seat && isInUnit(playerName, seat.myName));
  const flip = useFlipOut();

  // Online each player has their own phone: no need to pass it, go straight to the secret step.
  useEffect(() => {
    if (!seat) void playSoundEffect('turn');
    if (mine) onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, playerName]);

  if (seat) {
    return (
      <Card style={styles.pass}>
        <AppText variant="eyebrow" align="center">
          {mine ? 'Sua vez' : 'Vez de'}
        </AppText>
        <AppText variant="display" align="center">
          {playerName}
        </AppText>
      </Card>
    );
  }

  return (
    <Animated.View style={flip.style}>
    <Card style={styles.pass}>
      <View style={[styles.passIcon, { backgroundColor: colors.accentSoft }]}>
        <Ionicons name="phone-portrait-outline" size={30} color={colors.accentText} />
      </View>
      <AppText variant="eyebrow" align="center">
        Passe o celular para
      </AppText>
      <AppText variant="display" align="center">
        {playerName}
      </AppText>
      {instruction ? (
        <AppText align="center" variant="caption">
          {instruction}
        </AppText>
      ) : null}
      <AppButton
        label={actionLabel}
        icon="eye-outline"
        onPress={() => {
          // The card turns away and the secret screen turns in from the other side.
          void playSoundEffect('reveal');
          requestFlipIn();
          flip.flipOut(onReady);
        }}
        style={styles.fullWidth}
      />
    </Card>
    </Animated.View>
  );
}

/** Small "Rodada 2 de 10" label with a progress bar. */
export function RoundBadge({ round, total, label }: { round: number; total: number; label?: string }) {
  const { colors } = useAppTheme();
  const progress = total > 0 ? Math.min(1, round / total) : 0;
  return (
    <View style={styles.roundBadge}>
      <View style={styles.rowBetween}>
        <AppText variant="eyebrow">{`Rodada ${round} de ${total}`}</AppText>
        {label ? <AppText variant="caption">{label}</AppText> : null}
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: colors.accent }]} />
      </View>
    </View>
  );
}

type BarRow = { id: string; label: string; value: number; highlight?: boolean; note?: string };

/** Horizontal bars that grow when shown, e.g. votes per player. */
export function ResultBars({ rows, unit = 'voto', unitPlural = 'votos' }: { rows: BarRow[]; unit?: string; unitPlural?: string }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <View style={styles.bars}>
      {rows.map((row, index) => (
        <ResultBar key={row.id} row={row} ratio={row.value / max} delay={index * 70} unit={row.value === 1 ? unit : unitPlural} />
      ))}
    </View>
  );
}

function ResultBar({ row, ratio, delay, unit }: { row: BarRow; ratio: number; delay: number; unit: string }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const grow = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);

  // Slides the fill in from the left (transform only, so it runs on the native side).
  useEffect(() => {
    if (reduced) {
      grow.setValue(ratio);
      return;
    }
    grow.setValue(0);
    Animated.spring(grow, { toValue: ratio, delay, useNativeDriver: true, speed: 10, bounciness: 4 }).start();
  }, [delay, grow, ratio, reduced]);

  const translateX = grow.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  return (
    <View style={styles.barRow} accessible accessibilityLabel={`${row.label}: ${row.value} ${unit}`}>
      <View style={styles.rowBetween}>
        <AppText variant="subtitle" style={styles.flex}>
          {row.label}
        </AppText>
        <AppText variant="caption" tone={row.highlight ? 'accent' : 'muted'}>{`${row.value} ${unit}`}</AppText>
      </View>
      <View style={[styles.track, styles.barTrack, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.View style={[styles.fill, { width, backgroundColor: row.highlight ? colors.accent : colors.muted, transform: [{ translateX }] }]} /> : null}
      </View>
      {row.note ? <AppText variant="caption">{row.note}</AppText> : null}
    </View>
  );
}

const SCORE_ROW_STEP = 36 + spacing.sm * 2 + 2 + spacing.sm;

/**
 * Ranking list with positions; `gained` shows "+N" next to players who scored this round.
 * The "+N" pops, the points count up and players who passed someone slide into their new place.
 */
export function Scoreboard({ rows, gained = {}, title = 'Placar' }: { rows: RankingRow[]; gained?: Record<string, number>; title?: string }) {
  const before = previousOrder(rows, gained);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{title}</AppText>
      {rows.map((row, index) => (
        <ScoreRow key={row.playerId} row={row} gained={gained[row.playerId] ?? 0} moveFrom={(before[row.playerId] ?? index) - index} />
      ))}
    </Card>
  );
}

function ScoreRow({ row, gained, moveFrom }: { row: RankingRow; gained: number; moveFrom: number }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const points = useCountUp(row.points, row.points - gained, 250);
  const shift = useRef(new Animated.Value(reduced ? 0 : moveFrom * SCORE_ROW_STEP)).current;
  const pop = useRef(new Animated.Value(reduced || !gained ? 1 : 0)).current;
  const highlight = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) return;
    if (gained) {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, delay: 120, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
    }
    shift.setValue(moveFrom * SCORE_ROW_STEP);
    if (moveFrom !== 0) {
      Animated.spring(shift, { toValue: 0, delay: 250 + durations.countUp, useNativeDriver: true, speed: 12, bounciness: 6 }).start();
      highlight.setValue(1);
      Animated.timing(highlight, { toValue: 0, duration: 900, delay: 250 + durations.countUp, useNativeDriver: true }).start();
    }
  }, [gained, highlight, moveFrom, pop, reduced, row.points, shift]);

  return (
    <Animated.View style={[styles.scoreRow, { borderColor: colors.border, backgroundColor: colors.surfaceStrong, zIndex: moveFrom > 0 ? 2 : 1, transform: [{ translateY: shift }] }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scoreGlow, { backgroundColor: colors.accentSoft, opacity: highlight }]} />
      <View style={[styles.position, { backgroundColor: row.position === 1 ? colors.accent : colors.accentSoft }]}>
        <AppText variant="caption" style={{ color: row.position === 1 ? colors.onAccent : colors.accentText, fontFamily: fonts.display }}>
          {`${row.position}º`}
        </AppText>
      </View>
      <AppText variant="subtitle" style={styles.flex}>
        {row.playerId}
      </AppText>
      {gained ? (
        <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          <AppText variant="caption" tone="success" style={styles.gained}>
            {`+${gained}`}
          </AppText>
        </Animated.View>
      ) : null}
      <AppText variant="subtitle">{String(points)}</AppText>
    </Animated.View>
  );
}

const PODIUM_HEIGHTS: Record<number, number> = { 1: 120, 2: 88, 3: 64 };

/** Top three, tallest in the middle. Ties share a step. Steps rise 3rd, 2nd, 1st, then confetti falls. */
export function Podium({ rows }: { rows: RankingRow[] }) {
  const { height } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const top = [1, 2, 3].flatMap(position => {
    const group = rows.filter(row => row.position === position);
    return group.length ? [{ ...group[0], playerId: group.map(row => row.playerId).join(" · ") }] : [];
  });
  const reduced = useReducedMotion();
  const order = [top[1], top[0], top[2]].filter((row): row is RankingRow => Boolean(row));
  const lastDelay = (top.length - 1) * 180;
  return (
    <View style={styles.podiumWrap} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={styles.podium} accessibilityLabel={top.map((row) => `${row.position}º ${row.playerId}, ${row.points} pontos`).join('. ')}>
        {order.map((row) => (
          <PodiumStep key={row.playerId} row={row} delay={(top.length - top.indexOf(row) - 1) * 180} />
        ))}
      </View>
      {width > 0 && !reduced ? (
        <View pointerEvents="none" style={[styles.confettiArea, { height: height * 0.9 }]}>
          <Confetti width={width + spacing.lg * 2} height={height * 0.9} delay={lastDelay + 260} />
        </View>
      ) : null}
    </View>
  );
}

function PodiumStep({ row, delay }: { row: RankingRow; delay: number }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const stepHeight = PODIUM_HEIGHTS[row.position] ?? 64;
  const rise = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) return;
    Animated.spring(rise, { toValue: 1, delay, useNativeDriver: true, speed: 9, bounciness: 8 }).start();
  }, [delay, reduced, rise]);

  const label = rise.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] });
  return (
    <View style={styles.podiumColumn}>
      <Animated.View style={{ opacity: label, alignItems: 'center', transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [stepHeight, 0] }) }] }}>
        <AppText variant="subtitle" align="center" style={styles.podiumName}>
          {row.playerId}
        </AppText>
        <AppText variant="caption" align="center">{`${row.points} pts`}</AppText>
      </Animated.View>
      <View style={[styles.podiumClip, { height: stepHeight }]}>
        <Animated.View
          style={[
            styles.podiumStep,
            { height: stepHeight, backgroundColor: row.position === 1 ? colors.accent : colors.accentSoft, borderColor: colors.border, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [stepHeight, 0] }) }] }
          ]}
        >
          <AppText variant="title" style={{ color: row.position === 1 ? colors.onAccent : colors.accentText }}>
            {String(row.position)}
          </AppText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
  section: { gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  pass: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  passIcon: { width: 64, height: 64, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  roundBadge: { gap: 6 },
  track: { height: 8, borderRadius: radii.pill, borderWidth: 1, overflow: 'hidden' },
  barTrack: { height: 14 },
  fill: { height: '100%', borderRadius: radii.pill },
  bars: { gap: spacing.sm },
  barRow: { gap: 6 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, padding: spacing.sm },
  position: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  gained: { fontFamily: fonts.display },
  podiumWrap: { zIndex: 10 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: spacing.sm, paddingTop: spacing.md },
  podiumClip: { alignSelf: 'stretch', overflow: 'hidden', borderTopLeftRadius: radii.md, borderTopRightRadius: radii.md },
  confettiArea: { position: 'absolute', left: -spacing.lg, right: -spacing.lg, top: -spacing.xl * 3 },
  scoreGlow: { borderRadius: radii.md },
  podiumColumn: { flex: 1, alignItems: 'center', gap: 4, maxWidth: 120 },
  podiumName: { minHeight: 24 },
  podiumStep: { alignSelf: 'stretch', borderTopLeftRadius: radii.md, borderTopRightRadius: radii.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }
});

/** Tap players to mark them (e.g. who got the answer right). */
export function PlayerChecklist({ players, selected, onToggle, title }: { players: readonly string[]; selected: readonly string[]; onToggle: (player: string) => void; title?: string }) {
  return (
    <Card style={gameStyles.section}>
      {title ? <AppText variant="subtitle">{title}</AppText> : null}
      <View style={gameStyles.chips}>
        {players.map((player) => (
          <Chip key={player} label={player} icon={selected.includes(player) ? 'checkmark-circle' : 'ellipse-outline'} selected={selected.includes(player)} onPress={() => onToggle(player)} />
        ))}
      </View>
    </Card>
  );
}

/** - value + buttons for small counts. */
export function Stepper({ label, value, onChange, min = 0, max = 99 }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={gameStyles.stepper}>
      <AppText variant="subtitle" style={gameStyles.flex}>
        {label}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`Diminuir ${label}`} onPress={() => onChange(Math.max(min, value - 1))} style={[gameStyles.stepButton, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Ionicons name="remove" size={20} color={colors.text} />
      </Pressable>
      <AppText variant="subtitle" style={gameStyles.stepValue} align="center">
        {String(value)}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar ${label}`} onPress={() => onChange(Math.min(max, value + 1))} style={[gameStyles.stepButton, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Ionicons name="add" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

/**
 * Big countdown bar; turns red in the last 5 seconds. Pass `endsAt` (the match's end time) and the
 * bar slides down continuously on the native side instead of jumping once a second.
 */
export function CountdownBar({ secondsLeft, total, endsAt }: { secondsLeft: number; total: number; endsAt?: number }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const urgent = secondsLeft <= 5;
  const ratio = total > 0 ? Math.max(0, Math.min(1, secondsLeft / total)) : 0;
  const level = useRef(new Animated.Value(ratio)).current;
  const [width, setWidth] = useState(0);
  const pulse = useUrgentPulse(secondsLeft, urgent);

  useEffect(() => {
    if (!endsAt || reduced) return undefined;
    const now = Date.now();
    level.setValue(timeRatio(endsAt, now, total));
    const run = Animated.timing(level, { toValue: 0, duration: Math.max(0, endsAt - now), easing: Easing.linear, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [endsAt, level, reduced, total]);

  useEffect(() => {
    if (endsAt && !reduced) return;
    Animated.timing(level, { toValue: ratio, duration: reduced ? 0 : 250, useNativeDriver: true }).start();
  }, [endsAt, level, ratio, reduced]);

  const translateX = level.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
  return (
    <View style={gameStyles.countdown} accessibilityLabel={`${secondsLeft} segundos`}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <AppText variant="display" align="center" tone={urgent ? 'danger' : 'default'}>
          {String(secondsLeft)}
        </AppText>
      </Animated.View>
      <View style={[gameStyles.countTrack, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? <Animated.View style={[gameStyles.countFill, { width, backgroundColor: urgent ? colors.danger : colors.accent, transform: [{ translateX }] }]} /> : null}
      </View>
    </View>
  );
}

/** Row of selectable chips for a config option. */
export function ChoiceChips<T extends string | number>({ label, options, value, onChange, format }: { label: string; options: readonly T[]; value: T; onChange: (value: T) => void; format?: (value: T) => string }) {
  return (
    <Card style={gameStyles.section}>
      <AppText variant="subtitle">{label}</AppText>
      <View style={gameStyles.chips}>
        {options.map((option) => (
          <Chip key={String(option)} label={format ? format(option) : String(option)} selected={option === value} onPress={() => onChange(option)} />
        ))}
      </View>
    </Card>
  );
}

export type MatchHighlight = { label: string; value: string };
export function MatchCelebration({ rows, title, subtitle }: { rows?: RankingRow[]; title?: string; subtitle?: string }) {
  const { colors } = useAppTheme();
  const leaders = rows?.filter(row => row.position === 1) ?? [];
  const tied = leaders.length > 1;
  const hasRanking = leaders.length > 0;
  return <>
    <Card style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm, backgroundColor: colors.surfaceStrong, borderColor: colors.accent }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={tied ? 'people-outline' : hasRanking ? 'trophy-outline' : 'sparkles-outline'} size={38} color={colors.accentText} />
      </View>
      <AppText variant="eyebrow" align="center">Resultado final</AppText>
      <AppText variant="title" align="center">{title ?? (tied ? 'Empate!' : hasRanking ? 'Temos campeão!' : 'Boa, galera!')}</AppText>
      {hasRanking ? <>
        <AppText variant="title" align="center" tone="accent">{leaders.map(r => r.playerId).join(' · ')}</AppText>
        <AppText align="center">{tied ? `Todos em 1º lugar • ${leaders[0].points} ${leaders[0].points === 1 ? "ponto" : "pontos"}` : `${leaders[0].points} ${leaders[0].points === 1 ? "ponto" : "pontos"}`}</AppText>
      </> : null}
      {subtitle ? <AppText align="center">{subtitle}</AppText> : null}
    </Card>
    {hasRanking && !tied ? <Podium rows={rows!} /> : null}
  </>;
}

/** Shared final with honest ties and cooperative celebrations. */
export function FinalPanel({ rows, onPlayAgain, onChangeSettings, children, subtitle, celebrationTitle, highlights }: { rows?: RankingRow[]; onPlayAgain: () => void; onChangeSettings: () => void; children?: ReactNode; subtitle?: string; celebrationTitle?: string; highlights?: MatchHighlight[] }) {
  const online = useOnlineMatch();
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('victory');
  }, []);
  return (
    <>
      <MatchCelebration rows={rows} title={celebrationTitle} subtitle={subtitle} />
      {highlights?.length ? <Card style={gameStyles.section}>
        <AppText variant="subtitle">Destaques da partida</AppText>
        {highlights.map(h => <View key={h.label} style={{ gap: 4 }}><AppText variant="caption">{h.label}</AppText><AppText variant="subtitle">{h.value}</AppText></View>)}
      </Card> : null}
      {children}
      {rows && rows.length > 0 ? <Scoreboard rows={rows} title="Placar final" /> : null}
      <AppButton label="Jogar de novo" icon="refresh-outline" onPress={onPlayAgain} />
      <AppButton label="Alterar regras" icon="options-outline" variant="secondary" onPress={onChangeSettings} />
      <SimilarGames showBack={false} />
      <AppButton label={online ? "Voltar à sala" : "Voltar aos jogos"} icon="grid-outline" variant="ghost" onPress={() => online ? router.back() : router.replace('/modes')} />
    </>
  );
}

/** Shown when the player list is too short for the game. Never a dead end: it leads back to the
 * game's setup, where the player list opens right away. */
export function NotEnoughPlayers({ gameName, minPlayers, gameId }: { gameName: string; minPlayers: number; gameId?: string }) {
  const id = gameId ?? gameRegistry.find((game) => game.name === gameName)?.id;
  return (
    <Card style={gameStyles.section}>
      <AppText variant="subtitle">Faltam jogadores</AppText>
      <AppText>{`${gameName} precisa de pelo menos ${minPlayers} pessoas.`}</AppText>
      {id ? (
        <AppButton
          label="Adicionar jogadores"
          icon="person-add-outline"
          onPress={() => router.replace({ pathname: '/setup', params: { modeId: id, addPlayers: '1' } })}
        />
      ) : null}
      <AppButton label="Voltar" icon="arrow-back-outline" variant={id ? 'ghost' : 'secondary'} onPress={() => router.back()} />
    </Card>
  );
}

const gameStyles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stepButton: { width: 44, height: 44, borderRadius: radii.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 36 },
  countdown: { gap: spacing.xs },
  countTrack: { height: 12, borderRadius: radii.pill, borderWidth: 1, overflow: 'hidden' },
  countFill: { height: '100%', borderRadius: radii.pill }
});

/** Solo / Duplas switch with the drawn pairs and a "draw again" button (use with the usePairs hook). */
export function PairsPicker({
  mode,
  onModeChange,
  teams,
  onShuffle,
  canPair,
  hint,
  fixed,
  canTrio
}: {
  mode: PlayMode;
  onModeChange: (mode: PlayMode) => void;
  teams: readonly (readonly string[])[];
  onShuffle: () => void;
  canPair: boolean;
  hint?: string;
  /** Pairs are already chosen elsewhere (e.g. a game mode): show only the pairs. */
  fixed?: boolean;
  /** Also offer "Trios" (pass usePairs().canTrio). */
  canTrio?: boolean;
}) {
  return (
    <Card style={gameStyles.section}>
      <AppText variant="subtitle">{fixed ? 'Duplas' : 'Como jogar'}</AppText>
      {fixed ? null : canPair ? (
        <View style={gameStyles.chips}>
          <Chip label="Solo" icon="person-outline" selected={mode === 'solo'} onPress={() => onModeChange('solo')} />
          <Chip label="Duplas" icon="people-outline" selected={mode === 'duplas'} onPress={() => onModeChange('duplas')} />
          {canTrio ? <Chip label="Trios" icon="people-circle-outline" selected={mode === 'trios'} onPress={() => onModeChange('trios')} /> : null}
        </View>
      ) : (
        <AppText variant="caption">{`Modo duplas a partir de ${PAIRS_MIN_PLAYERS} jogadores.`}</AppText>
      )}
      {mode !== 'solo' ? (
        <>
          {hint ? <AppText variant="caption">{hint}</AppText> : null}
          {teams.map((team, index) => (
            <AppText key={team.join('|')}>{`${mode === 'trios' ? 'Trio' : 'Dupla'} ${index + 1}: ${teamName(team)}`}</AppText>
          ))}
          <AppButton label={mode === 'trios' ? 'Sortear outros trios' : 'Sortear outras duplas'} icon="shuffle-outline" variant="secondary" onPress={onShuffle} />
        </>
      ) : null}
    </Card>
  );
}
