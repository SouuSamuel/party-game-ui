import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGameArt } from '../games/art';
import type { GameDefinition } from '../games/types';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { GameArt } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Opens a game's setup: the shared '/setup' screen or the game's own. */
export function openGame(game: GameDefinition) {
  void playSoundEffect('click');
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

/** Card with the game's artwork, name and a short line under it. */
export function GameCard({ game, width, meta }: { game: GameDefinition; width?: number; meta?: string }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={() => openGame(game)}
      accessibilityRole="button"
      accessibilityLabel={`${game.name}. ${game.description}`}
      style={({ pressed }) => [styles.card, width ? { width } : styles.cardFlex, pressed && styles.pressed]}
    >
      <GameArt source={getGameArt(game.id)} style={styles.cardArt} />
      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
        {game.name}
      </Text>
      <Text style={[styles.cardMeta, { color: colors.muted }]} numberOfLines={1}>
        {meta ?? playersLabel(game)}
      </Text>
    </Pressable>
  );
}

const navItems: Array<{ label: string; icon: IconName; activeIcon: IconName; route: '/' | '/modes' | '/online' | '/rules' | '/settings' }> = [
  { label: 'Início', icon: 'home-outline', activeIcon: 'home', route: '/' },
  { label: 'Jogos', icon: 'grid-outline', activeIcon: 'grid', route: '/modes' },
  { label: 'Online', icon: 'globe-outline', activeIcon: 'globe', route: '/online' },
  { label: 'Regras', icon: 'book-outline', activeIcon: 'book', route: '/rules' },
  { label: 'Ajustes', icon: 'settings-outline', activeIcon: 'settings', route: '/settings' }
];

/** Floating bar at the bottom of the main screens. */
export function BottomNav() {
  const { colors } = useAppTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.nav, { bottom: Math.max(insets.bottom, 12) + 4, backgroundColor: colors.surface, borderColor: colors.border }]}>
      {navItems.map((item) => {
        const active = pathname === item.route;
        const color = active ? colors.accent : colors.muted;
        return (
          <Pressable
            key={item.route}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            onPress={() => {
              if (active) return;
              void playSoundEffect('click');
              if (item.route === '/') {
                router.dismissAll();
                return;
              }
              if (pathname === '/') router.push(item.route);
              else router.replace(item.route);
            }}
            style={styles.navItem}
          >
            <Ionicons name={active ? item.activeIcon : item.icon} size={22} color={color} />
            <Text style={[styles.navLabel, { color }]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Space to leave under scrolling content so the bottom bar does not cover it. */
export const BOTTOM_NAV_SPACE = 110;

const styles = StyleSheet.create({
  card: { gap: 6 },
  cardFlex: { flex: 1 },
  cardArt: { borderRadius: radii.md },
  cardTitle: { fontFamily: fonts.display, fontSize: 15, marginTop: 4 },
  cardMeta: { fontFamily: fonts.medium, fontSize: 12 },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  nav: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    height: 68,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4
  },
  navItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navLabel: { fontFamily: fonts.semibold, fontSize: 11 }
});
