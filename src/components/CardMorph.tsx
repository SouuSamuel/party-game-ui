import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, type ImageSourcePropType, type View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { isReducedMotion } from '../hooks/useReducedMotion';
import { durations, morphFrom, type Rect } from '../utils/motion';

/**
 * "Card becomes the screen": when a game card is tapped, its artwork grows from the card to where
 * the setup screen shows it, over a background that covers the old screen. The new screen opens
 * underneath, and the cover fades away once it is in place.
 */

type OpenFromCard = (card: View | null, art: ImageSourcePropType, go: () => void) => void;

const CardMorphContext = createContext<OpenFromCard>((_card, _art, go) => go());

/** Opens a screen with the card morph (falls back to a plain navigation). */
export function useCardMorph() {
  return useContext(CardMorphContext);
}

type Morph = { art: ImageSourcePropType; from: Rect };

export function CardMorphProvider({ children }: { children: ReactNode }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [morph, setMorph] = useState<Morph | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const veil = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const goRef = useRef<() => void>(() => undefined);
  const busy = useRef(false);

  // Where the setup screen draws the game's artwork (full width, 4:3, under the safe area).
  const target = useMemo<Rect>(() => {
    const artWidth = width - spacing.lg * 2;
    return { x: spacing.lg, y: insets.top + spacing.lg, width: artWidth, height: (artWidth * 3) / 4 };
  }, [insets.top, width]);

  const open = useCallback<OpenFromCard>((card, art, go) => {
    if (busy.current || !card || isReducedMotion()) {
      go();
      return;
    }
    busy.current = true;
    card.measureInWindow((x, y, cardWidth, cardHeight) => {
      if (!cardWidth || !cardHeight) {
        busy.current = false;
        go();
        return;
      }
      goRef.current = go;
      progress.setValue(0);
      veil.setValue(0);
      fade.setValue(1);
      setMorph({ art, from: { x, y, width: cardWidth, height: cardHeight } });
    });
  }, [fade, progress, veil]);

  useEffect(() => {
    if (!morph) return undefined;
    const navigate = setTimeout(() => goRef.current(), 120);
    Animated.parallel([
      Animated.timing(veil, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(progress, { toValue: 1, duration: durations.morph, easing: Easing.out(Easing.cubic), useNativeDriver: true })
    ]).start(() => {
      // Let the new screen settle under the cover, then reveal it.
      Animated.timing(fade, { toValue: 0, duration: 200, delay: 180, useNativeDriver: true }).start(() => {
        setMorph(null);
        busy.current = false;
      });
    });
    return () => clearTimeout(navigate);
  }, [fade, morph, progress, veil]);

  const start = morph ? morphFrom(morph.from, target) : undefined;

  return (
    <CardMorphContext.Provider value={open}>
      {children}
      {morph && start ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: veil }]} />
          <Animated.View
            style={[
              styles.art,
              {
                left: target.x,
                top: target.y,
                width: target.width,
                height: target.height,
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [start.translateX, 0] }) },
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [start.translateY, 0] }) },
                  { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [start.scaleX, 1] }) },
                  { scaleY: progress.interpolate({ inputRange: [0, 1], outputRange: [start.scaleY, 1] }) }
                ]
              }
            ]}
          >
            <Image source={morph.art} resizeMode="cover" style={styles.image} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </CardMorphContext.Provider>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', borderRadius: radii.lg, overflow: 'hidden' },
  image: { width: '100%', height: '100%' }
});
