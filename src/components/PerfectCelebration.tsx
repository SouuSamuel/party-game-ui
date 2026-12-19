import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { Confetti } from './motion';
import { AppButton, AppText } from './ui';

export type PerfectItem = { id: string; label: string; points: number; picture: ReactNode };

/** Timeline in ms: each picture lands in turn, then the score bursts. */
const FIRST_LANDING = 500;
const LANDING_STEP = 420;
const FLIGHT = 380;
const RAYS = 10;

/**
 * Full-screen celebration for a perfect score: the pictures fly in one by one while the score
 * counts up, then rays, a shock wave and confetti burst out. Tapping skips to the end; with
 * reduced motion it opens on the end state.
 */
export function PerfectCelebration({ items, name, title, onClose }: { items: readonly PerfectItem[]; name: string; title: string; onClose: () => void }) {
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [landed, setLanded] = useState(0);
  const [burst, setBurst] = useState(false);
  const flights = useRef(items.map(() => new Animated.Value(0))).current;
  const pop = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finished = useRef(false);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function finish() {
    if (finished.current) return;
    finished.current = true;
    clearTimers();
    flights.forEach((flight) => {
      flight.stopAnimation();
      flight.setValue(1);
    });
    setLanded(items.length);
    setBurst(true);
    void hapticSuccess();
    void playSoundEffect('victory');
    if (reduced) {
      pop.setValue(1);
      wave.setValue(1);
      return;
    }
    Animated.spring(pop, { toValue: 1, speed: 8, bounciness: 14, useNativeDriver: true }).start();
    Animated.timing(wave, { toValue: 1, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }

  useEffect(() => {
    if (reduced) {
      finish();
      return undefined;
    }
    items.forEach((_, index) => {
      const start = FIRST_LANDING + index * LANDING_STEP;
      Animated.timing(flights[index], { toValue: 1, delay: start, duration: FLIGHT, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
      timers.current.push(
        setTimeout(() => {
          setLanded(index + 1);
          void hapticTap();
          void playSoundEffect('select');
        }, start + FLIGHT * 0.6)
      );
    });
    timers.current.push(setTimeout(finish, FIRST_LANDING + items.length * LANDING_STEP + FLIGHT));
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 16000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => {
      clearTimers();
      loop.stop();
    };
    // Plays again only if the phone's reduced motion setting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const radius = Math.min(width * 0.33, height * 0.18, 136);
  const stage = radius * 2 + 104;
  const ray = Math.hypot(width, height) / 2 + 80;
  const score = items.slice(0, landed).reduce((sum, item) => sum + item.points, 0);
  const total = useMemo(() => items.reduce((sum, item) => sum + item.points, 0), [items]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={burst ? onClose : finish}>
      <Pressable style={[styles.screen, { backgroundColor: colors.background }, height < 640 && styles.compact]} onPress={burst ? undefined : finish} accessible={false}>
        <View style={styles.titleArea}>
          <Animated.View style={{ opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
            <AppText variant="display" align="center" style={{ color: colors.amber }}>
              {title}
            </AppText>
          </Animated.View>
        </View>

        <View style={{ width: stage, height: stage }}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.rays,
              { width: ray * 2, height: ray * 2, left: stage / 2 - ray, top: stage / 2 - ray, opacity: pop.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16], extrapolate: 'clamp' }), transform: [{ rotate }] }
            ]}
          >
            {Array.from({ length: RAYS }, (_, index) => (
              <View key={index} style={[styles.ray, { left: ray - ray * 0.16, height: ray * 2, transform: [{ rotate: `${(360 / RAYS) * index}deg` }] }]}>
                <View style={{ borderTopWidth: ray, borderTopColor: colors.amber, borderLeftWidth: ray * 0.16, borderRightWidth: ray * 0.16, borderLeftColor: 'transparent', borderRightColor: 'transparent' }} />
              </View>
            ))}
          </Animated.View>

          <View style={styles.center} pointerEvents="none">
            <Animated.View
              style={[
                styles.wave,
                { borderColor: colors.amber, opacity: wave.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.4, 5] }) }] }
              ]}
            />
          </View>

          <View style={styles.center} accessible accessibilityLabel={`${name}: ${total} de ${total} pontos`}>
            <Animated.View style={{ alignItems: 'center', transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.15] }) }] }}>
              <AppText style={[styles.score, { color: burst ? colors.amber : colors.text }]}>{String(score)}</AppText>
              <AppText variant="subtitle">{`de ${total}`}</AppText>
            </Animated.View>
          </View>

          {items.map((item, index) => {
            const angle = (Math.PI * 2 * index) / items.length - Math.PI / 2;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            const flight = flights[index];
            return (
              <Animated.View
                key={item.id}
                pointerEvents="none"
                style={[
                  styles.item,
                  {
                    left: stage / 2 - ITEM_WIDTH / 2 + x,
                    top: stage / 2 - ITEM_HEIGHT / 2 + y,
                    opacity: flight.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                    transform: [
                      { translateX: flight.interpolate({ inputRange: [0, 1], outputRange: [x * 2.4, 0] }) },
                      { translateY: flight.interpolate({ inputRange: [0, 1], outputRange: [y * 2.4, 0] }) },
                      { scale: flight.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }
                    ]
                  }
                ]}
              >
                <View style={[styles.picture, { borderColor: colors.amber }]}>{item.picture}</View>
                <AppText variant="caption" align="center" tone="default">{`${item.label} ${item.points}`}</AppText>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View style={[styles.footer, { opacity: pop }]} pointerEvents={burst ? 'auto' : 'none'}>
          <AppText variant="title" align="center">
            {name}
          </AppText>
          <AppText align="center">Nota máxima nos 5 atributos!</AppText>
          <AppButton label="Continuar" icon="arrow-forward-outline" onPress={onClose} disabled={!burst} />
        </Animated.View>

        {burst ? <Confetti width={width} height={height} count={70} /> : null}
      </Pressable>
    </Modal>
  );
}

const ITEM_WIDTH = 104;
const ITEM_HEIGHT = 92;

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.lg, overflow: 'hidden' },
  compact: { gap: 0, paddingVertical: spacing.sm },
  titleArea: { alignSelf: 'stretch', zIndex: 2 },
  rays: { position: 'absolute' },
  ray: { position: 'absolute', top: 0 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  wave: { width: 120, height: 120, borderRadius: 60, borderWidth: 6 },
  score: { fontFamily: fonts.display, fontSize: 64, lineHeight: 70 },
  item: { position: 'absolute', width: ITEM_WIDTH, height: ITEM_HEIGHT, alignItems: 'center', gap: 4 },
  picture: { borderWidth: 2, borderRadius: radii.lg, padding: 2 },
  footer: { alignSelf: 'stretch', gap: spacing.sm, zIndex: 2 }
});
