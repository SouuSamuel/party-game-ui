import { router } from 'expo-router';
import { View } from 'react-native';
import { WelcomeIntro } from '../components/WelcomeIntro';

/** Ajustes > Ver apresentação. */
export default function IntroScreen() {
  return (
    <View style={{ flex: 1 }}>
      <WelcomeIntro onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </View>
  );
}
