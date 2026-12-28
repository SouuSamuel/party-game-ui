import { useDiscovery } from '../hooks/useDiscovery';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { getSoundEnabled, getSoundVolume, playSoundEffect, setSoundEnabled, setSoundVolume } from '../utils/audio';
import { soundVolumes, volumeLabels, type SoundVolume } from '../utils/soundCues';
import { AppButton, AppHeader, AppScreen, Card } from '../components/ui';
import { fonts, spacing, themeNames, themes, typography, useThemeController } from '../styles/theme';
import { BrandMark } from '../components/brand';
import { currentUpdate, formatUpdateDate } from '../utils/updateInfo';
import { BOTTOM_NAV_SPACE } from '../components/home';

export default function SettingsScreen() {
  const { clearDiscovery } = useDiscovery();
  const { theme, themeName, setThemeName } = useThemeController();
  const { colors } = theme;
  const [soundsEnabled, setSoundsEnabled] = useState(true);
  const [volume, setVolume] = useState<SoundVolume>('medium');
  const update = currentUpdate();
  const appVersion = Constants.expoConfig?.version ?? '';
  const [wipe, setWipe] = useState<'idle' | 'confirm' | 'done'>('idle');

  useEffect(() => {
    void getSoundEnabled().then(setSoundsEnabled);
    void getSoundVolume().then(setVolume);
  }, []);

  function toggleSounds() {
    const nextValue = !soundsEnabled;
    setSoundsEnabled(nextValue);
    void setSoundEnabled(nextValue).then(() => {
      if (nextValue) void playSoundEffect('correct');
    });
  }

  async function chooseVolume(next: SoundVolume) {
    setVolume(next);
    await setSoundVolume(next);
    void playSoundEffect('correct');
  }

  /** Deletes everything the app saved on this phone (names, playlists, preferences, last room, online sign-in). */
  async function wipeDeviceData() {
    await clearDiscovery();
    await AsyncStorage.clear().catch(() => undefined);
    setWipe('done');
  }

  const legalLinks = [
    { route: '/privacidade', icon: 'shield-checkmark-outline', title: 'Política de Privacidade', description: 'Quais dados o app usa e por quanto tempo.' },
    { route: '/termos', icon: 'document-text-outline', title: 'Termos de Uso', description: 'As regras de uso, em poucas linhas.' },
    { route: '/licencas', icon: 'ribbon-outline', title: 'Licenças', description: 'Bibliotecas, fontes e músicas do Deezer.' },
  ] as const;

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={settingsStyles.safe} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={settingsStyles.scroll}>
        <AppHeader title="Ajustes" />
        <View style={settingsStyles.content}>
          <Card style={settingsStyles.card}>
            <View style={settingsStyles.optionRow}>
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Sons do jogo</Text>
                <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>Efeitos de toque, acerto, erro, relógio e vitória.</Text>
              </View>
              <Switch
                value={soundsEnabled}
                onValueChange={toggleSounds}
                accessibilityLabel="Sons do jogo"
                trackColor={{ false: colors.surfaceStrong, true: colors.accent }}
                thumbColor={soundsEnabled ? colors.onAccent : colors.mutedStrong}
                ios_backgroundColor={colors.surfaceStrong}
              />
            </View>
            {soundsEnabled ? (
              <View style={settingsStyles.volumeRow} accessibilityRole="radiogroup" accessibilityLabel="Volume dos sons">
                {soundVolumes.map((level) => (
                  <Pressable
                    key={level}
                    onPress={() => void chooseVolume(level)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: level === volume }}
                    style={[
                      settingsStyles.volumeButton,
                      { backgroundColor: level === volume ? colors.accentSoft : colors.surfaceStrong, borderColor: level === volume ? colors.accent : colors.border },
                    ]}
                  >
                    <Text style={[settingsStyles.themeText, { color: level === volume ? colors.accentText : colors.text }]}>{volumeLabels[level]}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>

          <Card style={settingsStyles.card}>
            <Text style={[settingsStyles.sectionTitle, { color: colors.text }]}>Cor de destaque</Text>
            <View style={settingsStyles.themeGrid}>
              {themeNames.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => {
                    void setThemeName(name);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: name === themeName }}
                  style={[
                    settingsStyles.themeButton,
                    { backgroundColor: colors.surfaceStrong, borderColor: name === themeName ? colors.accent : colors.border },
                  ]}
                >
                  <View style={[settingsStyles.swatch, { backgroundColor: themes[name].colors.accent }]} />
                  <Text style={[settingsStyles.themeText, { color: colors.text }]}>{themes[name].label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>

          <Card style={settingsStyles.listCard}>
            <Pressable onPress={() => router.push('/rules')} accessibilityRole="button" accessibilityLabel="Regras de todos os jogos" style={settingsStyles.linkRow}>
              <Ionicons name="book-outline" size={20} color={colors.accentText} />
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Regras dos jogos</Text>
                <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>Como joga cada um, em poucas linhas.</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
            <View style={[settingsStyles.divider, { backgroundColor: colors.border }]} />
            <Pressable onPress={() => router.push('/intro')} accessibilityRole="button" accessibilityLabel="Ver a apresentação" style={settingsStyles.linkRow}>
              <Ionicons name="sparkles-outline" size={20} color={colors.accentText} />
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Apresentação</Text>
                <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>A abertura da primeira vez que o app abre.</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          </Card>

          <Card style={settingsStyles.listCard}>
            {legalLinks.map((link) => (
              <View key={link.route}>
                <Pressable onPress={() => router.push(link.route)} accessibilityRole="button" accessibilityLabel={link.title} style={settingsStyles.linkRow}>
                  <Ionicons name={link.icon} size={20} color={colors.accentText} />
                  <View style={settingsStyles.flex}>
                    <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>{link.title}</Text>
                    <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>{link.description}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                </Pressable>
                <View style={[settingsStyles.divider, { backgroundColor: colors.border }]} />
              </View>
            ))}
            <Pressable
              onPress={() => setWipe((current) => (current === 'idle' ? 'confirm' : current))}
              accessibilityRole="button"
              accessibilityLabel="Apagar dados deste aparelho"
              disabled={wipe === 'done'}
              style={settingsStyles.linkRow}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Apagar dados deste aparelho</Text>
                <Text style={[settingsStyles.optionDescription, { color: wipe === 'done' ? colors.success : colors.mutedStrong }]}>
                  {wipe === 'done'
                    ? 'Pronto, apagado. Feche e abra o app para começar do zero.'
                    : 'Nomes salvos, playlists recentes, preferências e a última sala online.'}
                </Text>
              </View>
            </Pressable>
            {wipe === 'confirm' ? (
              <View style={settingsStyles.confirmRow}>
                <AppButton label="Cancelar" variant="secondary" style={settingsStyles.flex} onPress={() => setWipe('idle')} />
                <AppButton label="Apagar" icon="trash-outline" variant="danger" style={settingsStyles.flex} onPress={() => void wipeDeviceData()} />
              </View>
            ) : null}
          </Card>

          <View style={settingsStyles.about}>
            <BrandMark size={44} />
            <Text style={[settingsStyles.sectionTitle, { color: colors.text }]}>GroupGames {appVersion}</Text>
            <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>
              {update ? `Atualizado em ${formatUpdateDate(update.createdAt)}` : 'Versão original da instalação'}
            </Text>
            <Text style={[settingsStyles.credit, { color: colors.muted }]}>Feito por Samuel Nascimento</Text>
          </View>
        </View>
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const settingsStyles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: BOTTOM_NAV_SPACE },
  content: { gap: spacing.md },
  listCard: { paddingVertical: spacing.xs },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 64 },
  divider: { height: 1, marginLeft: 32 },
  confirmRow: { flexDirection: 'row', gap: spacing.sm, paddingBottom: spacing.sm },
  about: { alignItems: 'center', gap: 4, paddingTop: spacing.md },
  card: { gap: spacing.sm },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  optionTitle: { ...typography.h3 },
  optionDescription: { ...typography.caption, marginTop: 4 },
  statusButton: { minWidth: 126 },
  sectionTitle: { ...typography.h3 },
  versionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  volumeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  volumeButton: { flex: 1, minHeight: 44, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  themeButton: { width: '48%', minHeight: 54, borderRadius: 16, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  themeText: { fontFamily: fonts.semibold },
  credit: { textAlign: 'center', fontFamily: fonts.semibold, fontSize: 12, marginTop: spacing.sm },
});
