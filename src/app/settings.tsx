import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { getSoundEnabled, getSoundVolume, playSoundEffect, setSoundEnabled, setSoundVolume } from '../utils/audio';
import { soundVolumes, volumeLabels, type SoundVolume } from '../utils/soundCues';
import { AppHeader, AppScreen, Card } from '../components/ui';
import { fonts, spacing, themeNames, themes, typography, useThemeController } from '../styles/theme';
import { BrandMark } from '../components/brand';
import { currentUpdate, formatUpdateDate } from '../utils/updateInfo';
import { BOTTOM_NAV_SPACE } from '../components/home';

export default function SettingsScreen() {
  const { theme, themeName, setThemeName } = useThemeController();
  const { colors } = theme;
  const [soundsEnabled, setSoundsEnabled] = useState(true);
  const [volume, setVolume] = useState<SoundVolume>('medium');
  const update = currentUpdate();
  const appVersion = Constants.expoConfig?.version ?? '';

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
                    void playSoundEffect('tap');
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
