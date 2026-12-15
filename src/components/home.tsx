import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGameArt } from '../games/art';
import type { GameDefinition } from '../games/types';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticTap } from '../utils/haptics';
import { bouncy } from '../utils/motion';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useCardMorph } from './CardMorph';
import { PressableScale } from './motion';
import { GameArt } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Opens a game's setup: the shared '/setup' screen or the game's own. */
export function openGame(game: GameDefinition, { silent = false }: { silent?: boolean } = {}) {
  if (!silent) void playSoundEffect('tap');
  if (game.setupRoute === '/setup') {
    router.push({ pathname: '/setup', params: { modeId: game.id } });
    return;
  }
  router.push(game.setupRoute);
}

export function playersLabel(game: GameDefinition) {
  if (game.maxPlayers) return `${game.minPlayers}–${game.maxPlayers} jogadores`;
  return `${game.minPlayers}+ jogadores`;
}

/** Card with the game's artwork, name and a short line under it. Tapping it grows the art into the setup screen. */
export function GameCard({ game, width, meta }: { game: GameDefinition; width?: number; meta?: string }) {
  const { colors } = useAppTheme();
  const openFromCard = useCardMorph();
  const artRef = useRef<View>(null);
  const art = getGameArt(game.id);
  return (
    <PressableScale
      haptic
      onPress={() => {
        void playSoundEffect('tap');
        openFromCard(artRef.current, art, () => openGame(game, { silent: true }));
      }}
      accessibilityRole="button"
      accessibilityLabel={`${game.name}. ${game.description}`}
      style={[styles.card, width ? { width } : styles.cardFlex]}
    >
      <View ref={artRef} collapsable={false}>
        <GameArt source={art} style={styles.cardArt} />
      </View>
      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
        {game.name}
      </Text>
      <Text style={[styles.cardMeta, { color: colors.muted }]} numberOfLines={1}>
        {meta ?? playersLabel(game)}
      </Text>
    </PressableScale>
  );
}

type TabRoute = '/' | '/modes' | '/online' | '/rules' | '/settings';

const navItems: Array<{ label: string; icon: IconName; activeIcon: IconName; route: TabRoute }> = [
  { label: 'Início', icon: 'home-outline', activeIcon: 'home', route: '/' },
  { label: 'Jogos', icon: 'grid-outline', activeIcon: 'grid', route: '/modes' },
  { label: 'Online', icon: 'globe-outline', activeIcon: 'globe', route: '/online' },
  { label: 'Regras', icon: 'book-outline', activeIcon: 'book', route: '/rules' },
  { label: 'Ajustes', icon: 'settings-outline', activeIcon: 'settings', route: '/settings' }
];

/** Routes that show the bottom bar. */
export const TAB_ROUTES: readonly string[] = navItems.map((item) => item.route);

/** Floating bar at the bottom of the main screens. Drawn once in the root layout, so it never
 * flashes when the tab changes; a pill slides to the active tab and the bar slides away elsewhere. */
export function BottomNav() {
  const { colors } = useAppTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const activeIndex = navItems.findIndex((item) => item.route === pathname);
  const visible = activeIndex >= 0;
  const [barWidth, setBarWidth] = useState(0);
  const pill = useRef(new Animated.Value(Math.max(0, activeIndex))).current;
  const hidden = useRef(new Animated.Value(visible ? 0 : 1)).current;
  const itemWidth = barWidth > 0 ? (barWidth - NAV_PADDING * 2) / navItems.length : 0;

  useEffect(() => {
    if (activeIndex < 0) return;
    if (reduced) pill.setValue(activeIndex);
    else Animated.spring(pill, { toValue: activeIndex, useNativeDriver: true, speed: 18, bounciness: 7 }).start();
  }, [activeIndex, pill, reduced]);

  useEffect(() => {
    if (reduced) hidden.setValue(visible ? 0 : 1);
    else Animated.spring(hidden, { toValue: visible ? 0 : 1, useNativeDriver: true, speed: 20, bounciness: visible ? 6 : 0 }).start();
  }, [hidden, reduced, visible]);

  const bottom = Math.max(insets.bottom, 12) + 4;
  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
      style={[
        styles.nav,
        { bottom, backgroundColor: colors.surface, borderColor: colors.border },
        { opacity: hidden.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: hidden.interpolate({ inputRange: [0, 1], outputRange: [0, 68 + bottom + 16] }) }] }
      ]}
    >
      {itemWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.pill, { width: itemWidth - 8, backgroundColor: colors.accentSoft, transform: [{ translateX: pill.interpolate({ inputRange: [0, 1], outputRange: [0, itemWidth] }) }] }]}
        />
      ) : null}
      {navItems.map((item, index) => (
        <NavItem
          key={item.route}
          item={item}
          active={index === activeIndex}
          onPress={() => {
            if (pathname === item.route) return;
            void playSoundEffect('tap');
            void hapticTap();
            if (item.route === '/') {
              router.dismissAll();
              return;
            }
            if (pathname === '/') router.push(item.route);
            else router.replace(item.route);
          }}
        />
      ))}
    </Animated.View>
  );
}

function NavItem({ item, active, onPress }: { item: (typeof navItems)[number]; active: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(1)).current;
  const color = active ? colors.accent : colors.muted;

  useEffect(() => {
    if (!active || reduced) return;
    pop.setValue(0.8);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, ...bouncy, bounciness: 14 }).start();
  }, [active, pop, reduced]);

  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={item.label} onPress={onPress} style={styles.navItem}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Ionicons name={active ? item.activeIcon : item.icon} size={22} color={color} />
      </Animated.View>
      <Text style={[styles.navLabel, { color }]}>{item.label}</Text>
    </Pressable>
  );
}

/** Space to leave under scrolling content so the bottom bar does not cover it. */
export const BOTTOM_NAV_SPACE = 110;

const NAV_PADDING = 4;

const styles = StyleSheet.create({
  card: { gap: 6 },
  cardFlex: { flex: 1 },
  cardArt: { borderRadius: radii.md },
  cardTitle: { fontFamily: fonts.display, fontSize: 15, marginTop: 4 },
  cardMeta: { fontFamily: fonts.medium, fontSize: 12 },
  nav: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    height: 68,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NAV_PADDING
  },
  pill: { position: 'absolute', left: NAV_PADDING + 4, top: 6, bottom: 6, borderRadius: 18 },
  navItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navLabel: { fontFamily: fonts.semibold, fontSize: 11 }
});
