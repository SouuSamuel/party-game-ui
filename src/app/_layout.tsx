import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { ThemeProvider, useAppTheme } from '../styles/theme';
import { UpdateNotice } from '../components/UpdateNotice';
import { AppSplash, SplashFrame } from '../components/AppSplash';
import { WelcomeIntro } from '../components/WelcomeIntro';
import { INTRO_SEEN_KEY } from '../data/intro';
import { preloadSoundEffects } from '../utils/audio';
import { BottomNav } from '../components/home';
import { DiscoveryProvider } from '../hooks/useDiscovery';
import { CardMorphProvider } from '../components/CardMorph';

/** Main tabs cross-fade; everything else (games, setup, rooms) slides in from the side. */
const TAB_SCREENS = new Set(['index', 'modes', 'online', 'rules', 'settings']);

type Phase = 'splash' | 'intro' | 'ready';

function AppStack() {
  const theme = useAppTheme();
  const [phase, setPhase] = useState<Phase>('splash');
  const [introSeen, setIntroSeen] = useState<boolean>();

  useEffect(() => {
    void preloadSoundEffects();
    AsyncStorage.getItem(INTRO_SEEN_KEY)
      .then((value) => setIntroSeen(value === '1'))
      .catch(() => setIntroSeen(true));
  }, []);

  const endSplash = useCallback(() => setPhase((current) => (current === 'splash' ? 'intro' : current)), []);
  const endIntro = useCallback(() => {
    setPhase('ready');
    void AsyncStorage.setItem(INTRO_SEEN_KEY, '1').catch(() => undefined);
  }, []);

  // The intro shows only on the first launch; it sits under the opening, which reveals it.
  useEffect(() => {
    if (phase === 'intro' && introSeen) setPhase('ready');
  }, [phase, introSeen]);

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <CardMorphProvider>
        <Stack
          screenOptions={({ route }) => ({
            headerShown: false,
            animation: TAB_SCREENS.has(route.name) ? 'fade' : 'ios_from_right',
            animationDuration: TAB_SCREENS.has(route.name) ? 200 : 320,
            contentStyle: { backgroundColor: theme.colors.background },
          })}
        />
        <BottomNav />
      </CardMorphProvider>
      {phase === 'ready' && <UpdateNotice />}
      {phase !== 'ready' && introSeen === false && <WelcomeIntro onDone={endIntro} delay={1900} />}
      {phase === 'splash' && <AppSplash onDone={endSplash} />}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });

  // Wait for the fonts (they are bundled, so this is quick). On error, go on with the system font.
  if (!fontsLoaded && !fontError) {
    return <SplashFrame />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <DiscoveryProvider><AppStack /></DiscoveryProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
