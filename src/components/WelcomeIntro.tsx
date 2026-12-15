import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { introSlides } from '../data/intro';
import { getGameArt } from '../games/art';
import { fonts, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { BrandMark } from './brand';

const SLIDE_MS = 2600;

/** Darkens a #RRGGBB color by `amount` (0..1). */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/**
 * Welcome intro: the games' art rises out of a bed of clouds one at a time while the line above changes,
 * a little logo drifts across the sky, and "Bora jogar" stays at the bottom.
 */
export function WelcomeIntro({ onDone, delay = 0 }: { onDone: () => void; /** ms to wait before the first slide (e.g. while the opening plays on top). */ delay?: number }) {
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const [leaving, setLeaving] = useState(false);

  const rise = useRef(introSlides.map((_, i) => new Animated.Value(i === 0 ? 0 : 1))).current; // 0 shown, 1 under the clouds
  const text = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
    const exit = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    rise[0].setValue(1);
    Animated.parallel([
      Animated.spring(rise[0], { toValue: 0, friction: 6, tension: 50, delay: delay + 150, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 400, delay: delay + 200, useNativeDriver: true }),
    ]).start();
    let loops: Animated.CompositeAnimation[] = [];
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loops = [
        Animated.loop(Animated.timing(fly, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })),
        Animated.loop(
          Animated.sequence([
            Animated.timing(drift, { toValue: 1, duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(drift, { toValue: 0, duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ),
      ];
      loops.forEach((loop) => loop.start());
    });
    return () => loops.forEach((loop) => loop.stop());
  }, [drift, fly, rise, text]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      timer = setInterval(advance, SLIDE_MS);
    }, delay);
    function advance() {
      const current = indexRef.current;
      const next = (current + 1) % introSlides.length;
      indexRef.current = next;
      setIndex(next);
      Animated.parallel([
        Animated.timing(rise[current], { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.spring(rise[next], { toValue: 0, friction: 6, tension: 50, delay: 260, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(text, { toValue: 0, duration: 220, useNativeDriver: true }),
          Animated.timing(text, { toValue: 1, duration: 320, delay: 120, useNativeDriver: true }),
        ]),
      ]).start();
    }
    return () => {
      clearTimeout(start);
      if (timer) clearInterval(timer);
    };
  }, [delay, rise, text]);

  // Change the line while it is faded out.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setShown(index), index === 0 && shown === 0 ? 0 : 230);
    return () => clearTimeout(timer);
  }, [index, shown]);

  function finish() {
    if (leaving) return;
    setLeaving(true);
    void playSoundEffect('click');
    Animated.timing(exit, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(onDone);
  }

  const artWidth = Math.min(width * 0.84, 380);
  const artHeight = artWidth * 0.75;
  const bottomBar = insets.bottom + 96;
  const bedHeight = 110;
  const dark = shade(colors.accent, 0.14);
  const bubbles = [0.06, 0.3, 0.54, 0.78, 1.0];

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: colors.accent,
          transform: [{ translateY: exit.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }],
        },
      ]}
    >
      {/* Sky */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-10, 14] }) }] }]}>
        <View style={[styles.cloud, { width: 150, height: 70, top: height * 0.07, left: -30 }]} />
        <View style={[styles.cloud, { width: 110, height: 52, top: height * 0.15, right: -20 }]} />
        <View style={[styles.cloud, { width: 70, height: 34, top: height * 0.05, left: width * 0.56 }]} />
      </Animated.View>
      <Animated.View
        style={[
          styles.flyer,
          {
            top: insets.top + height * 0.08,
            transform: [
              { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [-70, width + 70] }) },
              { translateY: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -16, 0] }) },
              { rotate: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-12deg', '8deg', '-12deg'] }) },
            ],
          },
        ]}
      >
        <BrandMark size={52} onAccent />
      </Animated.View>

      <Animated.Text
        accessibilityRole="header"
        style={[
          styles.line,
          {
            color: colors.onAccent,
            top: insets.top + height * 0.2,
            opacity: text,
            transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          },
        ]}
      >
        {introSlides[shown].text}
      </Animated.Text>

      {/* Art rising from the clouds */}
      <View style={[styles.stage, { bottom: bottomBar + 54, height: artHeight + 40 }]}>
        {introSlides.map((slide, i) => (
          <Animated.View
            key={slide.game}
            style={[
              styles.art,
              {
                width: artWidth,
                height: artHeight,
                marginLeft: -artWidth / 2,
                transform: [{ translateY: rise[i].interpolate({ inputRange: [0, 1], outputRange: [0, artHeight * 1.35] }) }],
              },
            ]}
          >
            <Image source={getGameArt(slide.game)} style={styles.artImage} resizeMode="cover" />
          </Animated.View>
        ))}
      </View>

      {/* Bed of clouds, in front of the art */}
      <View style={[styles.bedFill, { height: bottomBar + 30, backgroundColor: dark }]} />
      <View style={[styles.bed, { bottom: bottomBar - 6, height: bedHeight }]}>
        {bubbles.map((x, i) => (
          <View key={`l${i}`} style={[styles.puff, { width: 120, height: 120, left: x * width - 60, top: i % 2 ? 10 : 0 }]} />
        ))}
        {bubbles.map((x, i) => (
          <View key={`d${i}`} style={[styles.puffDark, { width: 110, height: 110, left: (x + 0.12) * width - 55, top: i % 2 ? 44 : 52, backgroundColor: dark }]} />
        ))}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, backgroundColor: dark }]}>
        <Text style={[styles.note, { color: colors.onAccent }]}>Num celular só ou cada um no seu</Text>
        <Pressable
          onPress={finish}
          accessibilityRole="button"
          accessibilityLabel="Bora jogar"
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.buttonText}>Bora jogar</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cloud: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' },
  flyer: { position: 'absolute', left: 0 },
  line: { position: 'absolute', left: 24, right: 24, textAlign: 'center', fontFamily: fonts.display, fontSize: 30, lineHeight: 33, letterSpacing: -0.6 },
  stage: { position: 'absolute', left: 0, right: 0, overflow: 'visible' },
  art: { position: 'absolute', left: '50%', bottom: 0, borderRadius: 26, overflow: 'hidden' },
  artImage: { width: '100%', height: '100%' },
  bedFill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bed: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  puff: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.3)' },
  puffDark: { position: 'absolute', borderRadius: 999 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, gap: 10 },
  note: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 13, opacity: 0.75 },
  button: { minHeight: 56, borderRadius: 999, backgroundColor: '#0E1015', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#F4F1EA', fontFamily: fonts.bold, fontSize: 17 },
});
