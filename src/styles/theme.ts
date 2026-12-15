import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeName = 'lime' | 'neon' | 'calm' | 'party';

type ThemeColors = {
  background: string;
  backgroundSoft: string;
  surface: string;
  surfaceStrong: string;
  panel: string;
  panelStrong: string;
  panelLight: string;
  border: string;
  borderStrong: string;
  text: string;
  textDark: string;
  muted: string;
  mutedStrong: string;
  accent: string;
  accentSoft: string;
  /** Accent color for text and icons on the screen background (readable contrast). */
  accentText: string;
  onAccent: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  cyan: string;
  blue: string;
  lime: string;
  pink: string;
  amber: string;
  violet: string;
};

type ThemeGradients = {
  screen: readonly [string, string, string];
  screenAlt: readonly [string, string, string];
  primary: readonly [string, string];
  secondary: readonly [string, string];
  dark: readonly [string, string];
};

export type AppTheme = {
  name: ThemeName;
  label: string;
  isDark: boolean;
  colors: ThemeColors;
  gradients: ThemeGradients;
};

const THEME_KEY = '@hangout:theme';

/** "Noite de jogo": one graphite base for every theme; a theme only swaps the accent color. */
const base = {
  background: '#0E1015',
  backgroundSoft: '#13161C',
  surface: '#171A21',
  surfaceStrong: '#20242D',
  panel: '#171A21',
  panelStrong: '#20242D',
  panelLight: '#F4F1EA',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  text: '#F4F1EA',
  textDark: '#15171E',
  muted: '#8F96A3',
  mutedStrong: '#B4BAC5',
  danger: '#FF6B6B',
  dangerSoft: 'rgba(255,107,107,0.14)',
  success: '#5EE6A0',
  successSoft: 'rgba(94,230,160,0.14)',
  cyan: '#5ED8E6',
  blue: '#7FA8FF',
  lime: '#C6F24E',
  pink: '#FF8FB4',
  amber: '#FFD23F',
  violet: '#B8A6FF',
};

function makeTheme(name: ThemeName, label: string, accent: string, onAccent: string): AppTheme {
  return {
    name,
    label,
    isDark: true,
    colors: {
      ...base,
      accent,
      accentSoft: `${accent}24`,
      accentText: accent,
      onAccent,
    },
    gradients: {
      screen: [base.background, base.background, base.background],
      screenAlt: [base.background, base.background, base.background],
      primary: [accent, accent],
      secondary: [base.surface, base.surface],
      dark: [base.surfaceStrong, base.surfaceStrong],
    },
  };
}

export const themes: Record<ThemeName, AppTheme> = {
  lime: makeTheme('lime', 'Limão', '#C6F24E', '#141708'),
  neon: makeTheme('neon', 'Neon', '#B79CFF', '#160B2D'),
  calm: makeTheme('calm', 'Calmo', '#5EE6C8', '#062420'),
  party: makeTheme('party', 'Festa', '#FF8A5B', '#2A0E02'),
};

export const themeNames = Object.keys(themes) as ThemeName[];
export const radii = {
  sm: 12,
  md: 18,
  lg: 24,
  button: 18,
  card: 24,
  chip: 999,
  pill: 999,
};

export const spacing = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
};

/** Font families loaded in app/_layout.tsx. Android ignores fontWeight on custom fonts, so pick the family. */
export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const typography = {
  eyebrow: {
    fontSize: 12,
    fontFamily: fonts.bold,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
  },
  h1: {
    fontSize: 32,
    fontFamily: fonts.display,
    letterSpacing: -0.6,
  },
  h2: {
    fontSize: 24,
    fontFamily: fonts.display,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 18,
    fontFamily: fonts.display,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontFamily: fonts.regular,
    letterSpacing: 0,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fonts.medium,
    letterSpacing: 0,
  },
  button: {
    fontSize: 16,
    fontFamily: fonts.bold,
    letterSpacing: 0,
  },
};

export const shadows = {
  card: {},
};

type ThemeContextValue = {
  theme: AppTheme;
  themeName: ThemeName;
  setThemeName: (name: ThemeName) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: themes.lime,
  themeName: 'lime',
  setThemeName: async () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>('lime');

  useEffect(() => {
    void AsyncStorage.getItem(THEME_KEY).then((storedTheme) => {
      // 'dark' and 'light' were the old keys of the default theme.
      const name = storedTheme === 'dark' || storedTheme === 'light' ? 'lime' : storedTheme;
      if (name && name in themes) {
        setThemeNameState(name as ThemeName);
      }
    });
  }, []);

  async function setThemeName(name: ThemeName) {
    setThemeNameState(name);
    try {
      await AsyncStorage.setItem(THEME_KEY, name);
    } catch {
      // Keep the in-memory theme if storage is temporarily unavailable.
    }
  }

  const value = useMemo(
    () => ({
      theme: themes[themeName],
      themeName,
      setThemeName,
    }),
    [themeName]
  );

  return createElement(ThemeContext.Provider, { value }, children);
}

export function useThemeController() {
  return useContext(ThemeContext);
}

export function useAppTheme() {
  return useContext(ThemeContext).theme;
}
