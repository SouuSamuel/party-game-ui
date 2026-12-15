import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { hapticTap } from '../utils/haptics';
import { bouncy, confettiPieces, durations } from '../utils/motion';

/**
 * Motion building blocks. Everything here animates only transform and opacity with the native
 * driver, so it runs on the UI thread and stays smooth while JavaScript is busy.
 * Every piece jumps to its end state when the phone asks for reduced motion.
 */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale while pressed (default 0.96). */
  scaleTo?: number;
  /** Light vibration when the finger touches it. */
  haptic?: boolean;
};

/** Pressable that shrinks while pressed and springs back when released. */
export function PressableScale({ style, scaleTo = 0.96, haptic = false, onPressIn, onPressOut, disabled, children, ...rest }: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();

  function animate(toValue: number) {
    if (reduced) return;
    const config = toValue === 1 ? bouncy : { speed: 40, bounciness: 0 };
    Animated.spring(scale, { toValue, useNativeDriver: true, ...config }).start();
  }

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        if (!disabled) {
          animate(scaleTo);
          if (haptic) void hapticTap();
        }
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        animate(1);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Rises a little and fades in once, when it first appears. Use `delay` for cascades. */
export function FadeInUp({ children, delay = 0, distance = 14, style }: { children: ReactNode; delay?: number; distance?: number; style?: StyleProp<ViewStyle> }) {
  const progress = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, { toValue: 1, duration: durations.enter, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // Plays once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

// "Pass the phone" flips its card away; the next screen then flips in instead of fading.
let flipRequestedAt = 0;

/** Asks the next screen that appears (within half a second) to flip in. */
export function requestFlipIn() {
  flipRequestedAt = Date.now();
}

/** True once if a flip was just requested. */
export function takeFlipIn() {
  const requested = Date.now() - flipRequestedAt < 600;
  flipRequestedAt = 0;
  return requested;
}

/** Turns in from the side like the back of a card. */
export function FlipIn({ children, style, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    Animated.spring(progress, { toValue: 1, delay, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotateY = progress.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });
  const opacity = progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] });
  return <Animated.View style={[style, { opacity, transform: [{ perspective: 900 }, { rotateY }] }]}>{children}</Animated.View>;
}

/** Shared value for a card that flips away (0 facing up, 1 edge-on), and the style for it. */
export function useFlipOut() {
  const progress = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  function flipOut(done: () => void) {
    if (reduced) {
      done();
      return;
    }
    Animated.timing(progress, { toValue: 1, duration: durations.flip, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      done();
      progress.setValue(0);
    });
  }

  const style = {
    transform: [{ perspective: 900 }, { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }, { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }]
  };
  return { flipOut, style };
}

/** A number that counts from `from` to `to` when it appears (short, on the JS thread). */
export function useCountUp(to: number, from: number, delay = 0) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? to : from);

  useEffect(() => {
    if (reduced || from === to) {
      setValue(to);
      return undefined;
    }
    let frame = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (time: number) => {
        if (!start) start = time;
        const t = Math.min(1, (time - start) / durations.countUp);
        const eased = 1 - (1 - t) ** 3;
        setValue(Math.round(from + (to - from) * eased));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [delay, from, reduced, to]);

  return value;
}

/** Confetti that falls once over its parent. Put it last inside a view; it never takes touches. */
export function Confetti({ width, height, count = 36, delay = 0 }: { width: number; height: number; count?: number; delay?: number }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const palette = [colors.accent, colors.text, colors.pink, colors.cyan, colors.accent, colors.amber];
  const pieces = useRef(confettiPieces(count, width, palette.length)).current;
  const values = useRef(pieces.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (reduced) return;
    Animated.parallel(
      values.map((value, index) =>
        Animated.timing(value, { toValue: 1, duration: pieces[index].duration, delay: delay + pieces[index].delay, easing: Easing.bezier(0.3, 0.6, 0.6, 1), useNativeDriver: true })
      )
    ).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.confetti]}>
      {pieces.map((piece, index) => {
        const value = values[index];
        return (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              left: piece.x,
              top: -16,
              width: piece.width,
              height: piece.height,
              borderRadius: 2,
              backgroundColor: palette[piece.color],
              opacity: value.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) },
                { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, piece.drift] }) },
                { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.spin}deg`] }) }
              ]
            }}
          />
        );
      })}
    </View>
  );
}

/** Grey placeholder rows with a light sweeping across, while something loads. */
export function SkeletonRows({ rows = 3, label }: { rows?: number; label?: string }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const sweep = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (reduced) return undefined;
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduced, sweep]);

  const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-width, width] });
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label ?? 'Carregando'} style={styles.skeleton} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={[styles.skeletonThumb, { backgroundColor: colors.surfaceStrong }]} />
          <View style={styles.skeletonLines}>
            <View style={[styles.skeletonLine, { width: '78%', backgroundColor: colors.surfaceStrong }]} />
            <View style={[styles.skeletonLine, { width: '46%', backgroundColor: colors.surfaceStrong }]} />
          </View>
        </View>
      ))}
      {width > 0 && !reduced ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
          <LinearGradient colors={['rgba(14,16,21,0)', 'rgba(255,255,255,0.07)', 'rgba(14,16,21,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.fill} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  confetti: { zIndex: 10, overflow: 'visible' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  skeleton: { gap: spacing.sm, overflow: 'hidden' },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skeletonThumb: { width: 48, height: 48, borderRadius: radii.md },
  skeletonLines: { flex: 1, gap: 8 },
  skeletonLine: { height: 10, borderRadius: radii.pill }
});
