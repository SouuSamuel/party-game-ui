import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getSoundEnabled, playSoundEffect, setSoundEnabled } from '../utils/audio';
import { AppButton, AppHeader, AppScreen, Card } from '../components/ui';
import { fonts, spacing, themeNames, themes, typography, useThemeController } from '../styles/theme';
import { BrandMark } from '../components/brand';
import { currentUpdate, formatUpdateDate } from '../utils/updateInfo';

export default function SettingsScreen() {
  const { theme, themeName, setThemeName } = useThemeController();
  const { colors } = theme;
  const [soundsEnabled, setSoundsEnabled] = useState(true);
  const update = currentUpdate();

  useEffect(() => {
    void getSoundEnabled().then(setSoundsEnabled);
  }, []);

  function toggleSounds() {
    const nextValue = !soundsEnabled;
    setSoundsEnabled(nextValue);
    void setSoundEnabled(nextValue);
    if (nextValue) {
      void playSoundEffect('click');
    }
  }

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={settingsStyles.safe}>
        <AppHeader title="Configurações" eyebrow="GroupGames" onBack={() => router.back()} />
        <View style={settingsStyles.content}>
          <Card style={settingsStyles.card}>
            <View style={settingsStyles.optionRow}>
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Sons do jogo</Text>
                <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>Efeitos curtos para cliques, acertos e fim de turno.</Text>
              </View>
              <AppButton label={soundsEnabled ? 'Ativado' : 'Desativado'} variant={soundsEnabled ? 'primary' : 'secondary'} style={settingsStyles.statusButton} onPress={toggleSounds} />
            </View>
          </Card>

          <Card style={settingsStyles.card}>
            <Text style={[settingsStyles.sectionTitle, { color: colors.text }]}>Cor de destaque</Text>
            <View style={settingsStyles.themeGrid}>
              {themeNames.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => {
                    void playSoundEffect('click');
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

          <Card style={settingsStyles.card}>
            <View style={settingsStyles.optionRow}>
              <View style={settingsStyles.flex}>
                <Text style={[settingsStyles.optionTitle, { color: colors.text }]}>Apresentação</Text>
                <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>A abertura que aparece na primeira vez que o app abre.</Text>
              </View>
              <AppButton label="Ver" variant="secondary" style={settingsStyles.statusButton} onPress={() => router.push('/intro')} />
            </View>
          </Card>

          <Card style={settingsStyles.card}>
            <View style={settingsStyles.versionRow}>
              <BrandMark size={44} />
              <Text style={[settingsStyles.sectionTitle, { color: colors.text }]}>Versão do app</Text>
            </View>
            <Text style={[settingsStyles.optionDescription, { color: colors.mutedStrong }]}>
              {update ? `Atualização de ${formatUpdateDate(update.createdAt)}` : 'Versão instalada, sem atualização baixada.'}
            </Text>
          </Card>
        </View>
        <Text style={[settingsStyles.credit, { color: colors.muted }]}>Feito por Samuel Nascimento</Text>
      </SafeAreaView>
    </AppScreen>
  );
}

const settingsStyles = StyleSheet.create({
  safe: { flex: 1, padding: spacing.lg },
  content: { flex: 1, gap: spacing.md },
  card: { gap: spacing.sm },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  optionTitle: { ...typography.h3 },
  optionDescription: { ...typography.caption, marginTop: 4 },
  statusButton: { minWidth: 126 },
  sectionTitle: { ...typography.h3 },
  versionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  themeButton: { width: '48%', minHeight: 54, borderRadius: 16, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  themeText: { fontFamily: fonts.semibold },
  credit: { textAlign: 'center', fontFamily: fonts.bold, marginBottom: 6 },
});
