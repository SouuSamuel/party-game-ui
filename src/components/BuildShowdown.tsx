import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { buildStats, type BuildStat } from '../games/build-hero/content';
import type { BuildSlots } from '../games/build-hero/state';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticTap } from '../utils/haptics';
import { CharacterPortrait } from './CharacterPortrait';
import { AppButton, AppText, Card } from './ui';

export type ShowdownTeam = { name: string; slots: BuildSlots };

/** Each attribute in ms: the characters come in, then the ratings show, then the next attribute. */
const RATINGS_AT = 1100;
const NEXT_AT = 3000;

function rating(team: ShowdownTeam, stat: BuildStat) {
  return team.slots[stat.id]?.stats[stat.id] ?? 0;
}

/** Attribute-by-attribute confrontation between every team, playing by itself. `onDone` runs at the end. */
export function BuildShowdown({ teams, onDone }: { teams: readonly ShowdownTeam[]; onDone: () => void }) {
  const { colors } = useAppTheme();
  const [step, setStep] = useState({ index: 0, shown: false });
  const { index, shown } = step;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const stat = buildStats[index];

  useEffect(() => {
    const reveal = setTimeout(() => {
      setStep({ index, shown: true });
      void hapticTap();
      void playSoundEffect('reveal');
    }, RATINGS_AT);
    const next = setTimeout(() => {
      if (index + 1 < buildStats.length) setStep({ index: index + 1, shown: false });
      else doneRef.current();
    }, NEXT_AT);
    return () => {
      clearTimeout(reveal);
      clearTimeout(next);
    };
  }, [index]);

  const counted = buildStats.slice(0, index + (shown ? 1 : 0));
  const best = Math.max(...teams.map((team) => rating(team, stat)));
  const duel = teams.length === 2;

  return (
    <>
      <AppText variant="eyebrow" align="center">
        {`Confronto · ${index + 1} de ${buildStats.length}`}
      </AppText>
      <View style={styles.statRow}>
        <Ionicons name={stat.icon} size={30} color={colors.accentText} />
        <AppText variant="display">{stat.name}</AppText>
      </View>
      <Card style={duel ? styles.arena : { ...styles.arena, ...styles.grid }}>
        {teams.map((team, position) => (
          <Fighter
            key={`${team.name}:${stat.id}`}
            team={team}
            stat={stat}
            total={counted.reduce((sum, item) => sum + rating(team, item), 0)}
            from={position % 2 === 0 ? -1 : 1}
            size={duel ? 112 : 76}
            shown={shown}
            winner={rating(team, stat) === best}
            style={styles.half}
          />
        ))}
        {duel ? (
          <View pointerEvents="none" style={styles.versus}>
            <View style={[styles.versusBadge, { backgroundColor: colors.background, borderColor: colors.borderStrong }]}>
              <AppText variant="subtitle">VS</AppText>
            </View>
          </View>
        ) : null}
      </Card>
      <AppButton label="Pular para o resultado" icon="play-skip-forward-outline" variant="ghost" onPress={onDone} />
    </>
  );
}

type FighterProps = { team: ShowdownTeam; stat: BuildStat; total: number; from: 1 | -1; size: number; shown: boolean; winner: boolean; style: ViewStyle };

function Fighter({ team, stat, total, from, size, shown, winner, style }: FighterProps) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(0)).current;
  const result = useRef(new Animated.Value(0)).current;
  const character = team.slots[stat.id];

  useEffect(() => {
    if (reduced) enter.setValue(1);
    else Animated.timing(enter, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.3)), useNativeDriver: true }).start();
  }, [enter, reduced]);

  useEffect(() => {
    if (!shown) return;
    if (reduced) result.setValue(1);
    else Animated.spring(result, { toValue: 1, speed: 12, bounciness: 12, useNativeDriver: true }).start();
  }, [reduced, result, shown]);

  const scale = result.interpolate({ inputRange: [0, 1], outputRange: [1, winner ? 1.06 : 0.92] });
  const opacity = result.interpolate({ inputRange: [0, 1], outputRange: [1, winner ? 1 : 0.5], extrapolate: 'clamp' });
  return (
    <Animated.View
      style={[
        styles.fighter,
        style,
        {
          opacity: enter.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
          transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [from * 140, 0] }) }]
        }
      ]}
    >
      <AppText variant="subtitle" align="center">
        {team.name}
      </AppText>
      <AppText variant="caption" align="center">{`Total ${total}`}</AppText>
      <Animated.View style={[styles.fighter, { opacity, transform: [{ scale }] }]}>
        <View style={[styles.frame, { borderColor: shown && winner ? colors.accent : 'transparent' }]}>
          <CharacterPortrait character={character} size={size} />
        </View>
        <AppText tone="default" align="center">
          {character?.name ?? '-'}
        </AppText>
      </Animated.View>
      <Animated.View style={{ opacity: result, transform: [{ scale: result }] }}>
        <AppText variant="display" align="center" tone={winner ? 'accent' : 'muted'}>
          {shown ? String(rating(team, stat)) : ' '}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  arena: { flexDirection: 'row', justifyContent: 'center', gap: 0, overflow: 'hidden', paddingVertical: spacing.lg },
  grid: { flexWrap: 'wrap', rowGap: spacing.lg },
  half: { width: '50%' },
  fighter: { alignItems: 'center', gap: 4 },
  frame: { borderWidth: 3, borderRadius: radii.card, padding: 3 },
  versus: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  versusBadge: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }
});
