import { Image, type ImageStyle, type StyleProp } from 'react-native';
import type { ThemeName } from '../styles/theme';
import { useAppTheme } from '../styles/theme';

/** "G Itálico" logo (a die-block shaped like a G), one PNG per accent color (SVG source in assets/brand/src). */
const marks: Record<ThemeName, { dark: number; onAccent: number }> = {
  lime: { dark: require('../../assets/brand/mark-lime.png'), onAccent: require('../../assets/brand/mark-lime-on-accent.png') },
  neon: { dark: require('../../assets/brand/mark-neon.png'), onAccent: require('../../assets/brand/mark-neon-on-accent.png') },
  calm: { dark: require('../../assets/brand/mark-calm.png'), onAccent: require('../../assets/brand/mark-calm-on-accent.png') },
  party: { dark: require('../../assets/brand/mark-party.png'), onAccent: require('../../assets/brand/mark-party-on-accent.png') },
};

/** Same art as the app icon and the native splash: the glossy lime tile. */
export const iconMark = require('../../assets/brand/mark-icon.png');

export function markSource(theme: ThemeName, onAccent = false) {
  return onAccent ? marks[theme].onAccent : marks[theme].dark;
}

/** The logo. `onAccent` draws it for a background in the accent color. */
export function BrandMark({ size, onAccent, style }: { size: number; onAccent?: boolean; style?: StyleProp<ImageStyle> }) {
  const theme = useAppTheme();
  return (
    <Image
      source={markSource(theme.name, onAccent)}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityLabel="GroupGames"
    />
  );
}
