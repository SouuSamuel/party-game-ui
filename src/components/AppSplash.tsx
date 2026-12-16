import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { fonts, useAppTheme } from '../styles/theme';
import { iconMark, markSource } from './brand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { playSoundEffect } from '../utils/audio';

const SPLASH_DAY_KEY = '@groupgames:splash-day';

/** The full opening plays once a day; later launches only fade the logo out, so returning players get in fast. */
async function seenToday() {
  const today = new Date().toDateString();
  try {
    const last = await AsyncStorage.getItem(SPLASH_DAY_KEY);
    if (last === today) return true;
    await AsyncStorage.setItem(SPLASH_DAY_KEY, today);
  } catch {
    // Storage failing should never block the app: just play the full opening.
  }
  return false;
}

/** Logo size on the first frame; matches assets/splash.png on a phone, so the native splash hands over without a jump. */
export const SPLASH_MARK = 200;
const BASE = '#0E1015';
const native = true;

/** First frame of the opening: what the native splash shows. Used while fonts load. */
export function SplashFrame() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: BASE }]}>
      <Image source={iconMark} style={{ width: SPLASH_MARK, height: SPLASH_MARK }} resizeMode="contain" />
    </View>
  );
}

/**
 * Opening animation (about 2 s, first launch of the day; later ones take about 0.3 s), drawn over the app:
 * the accent color floods from the logo, the logo pops, the name slides in beside it,
 * then the color closes into a circle and shows the screen underneath.
 */
export function AppSplash({ onDone }: { onDone: () => void }) {
  const theme = useAppTheme();
  const { width, height } = useWindowDimensions();
  const diameter = Math.hypot(width, height) * 1.1;
  const [textWidth, setTextWidth] = useState(176);

  const flood = useRef(new Animated.Value(0)).current; // accent circle: 0 hidden, 1 full screen
  const base = useRef(new Animated.Value(1)).current; // graphite behind it
  const swap = useRef(new Animated.Value(0)).current; // 0 icon-style logo, 1 logo for the accent background
  const pop = useRef(new Animated.Value(0)).current; // 0..1 bounce
  const lock = useRef(new Animated.Value(0)).current; // 0 centered logo, 1 logo + name
  const fade = useRef(new Animated.Value(1)).current; // whole lockup

  useEffect(() => {
    let cancelled = false;
    const finish = () => !cancelled && onDone();
    void Promise.all([AccessibilityInfo.isReduceMotionEnabled(), seenToday()]).then(([reduce, quick]) => {
      if (cancelled) return;
      if (reduce || quick) {
        const delay = quick ? 120 : 400;
        Animated.timing(base, { toValue: 0, duration: 220, delay, useNativeDriver: native }).start(finish);
        Animated.timing(fade, { toValue: 0, duration: 220, delay, useNativeDriver: native }).start();
        return;
      }
      void playSoundEffect('splash');
      Animated.sequence([
        Animated.parallel([
          Animated.timing(flood, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
          Animated.timing(swap, { toValue: 1, duration: 160, delay: 60, useNativeDriver: native }),
          Animated.timing(pop, { toValue: 1, duration: 620, easing: Easing.out(Easing.back(2.2)), useNativeDriver: native }),
        ]),
        Animated.timing(base, { toValue: 0, duration: 1, useNativeDriver: native }),
        Animated.timing(lock, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        Animated.delay(520),
        Animated.parallel([
          Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: native }),
          Animated.timing(flood, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
        ]),
      ]).start(finish);
    });
    return () => {
      cancelled = true;
    };
  }, [base, fade, flood, lock, pop, swap, onDone]);

  // Final lockup: small logo + gap + name, centered as a group.
  const small = 0.42;
  const markVisual = SPLASH_MARK * small;
  const gap = 4;
  const total = markVisual * 0.8 + gap + textWidth;
  const markShift = -total / 2 + (markVisual * 0.8) / 2;
  const textLeft = -total / 2 + markVisual * 0.8 + gap;

  const markStyle = {
    transform: [
      { translateX: lock.interpolate({ inputRange: [0, 1], outputRange: [0, markShift] }) },
      { scale: Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }), lock.interpolate({ inputRange: [0, 1], outputRange: [1, small] })) },
      { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '0deg'] }) },
    ],
  };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BASE, opacity: base }]} />
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Animated.View
          style={{
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            backgroundColor: theme.colors.accent,
            transform: [{ scale: flood }],
          }}
        />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: fade }]}>
        <Animated.View style={[styles.mark, markStyle]}>
          <Animated.Image source={iconMark} style={[styles.markImage, { opacity: swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]} resizeMode="contain" />
          <Animated.Image source={markSource(theme.name, true)} style={[styles.markImage, { opacity: swap }]} resizeMode="contain" />
        </Animated.View>
        <Animated.Text
          onLayout={(event) => setTextWidth(event.nativeEvent.layout.width)}
          style={[
            styles.name,
            {
              color: theme.colors.onAccent,
              left: width / 2 + textLeft,
              opacity: lock,
              transform: [{ translateX: lock.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
            },
          ]}
        >
          GroupGames
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  mark: { width: SPLASH_MARK, height: SPLASH_MARK },
  markImage: { position: 'absolute', width: SPLASH_MARK, height: SPLASH_MARK },
  name: { position: 'absolute', fontFamily: fonts.display, fontSize: 32, letterSpacing: -0.8 },
});
