import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader, AppScreen, Card, Chip, GameArt } from '../components/ui';
import { getGameArt } from '../games/art';
import { gameRegistry } from '../games/registry';
import { fonts, spacing, typography, useAppTheme } from '../styles/theme';
import { BOTTOM_NAV_SPACE } from '../components/home';

export default function RulesScreen() {
  const theme = useAppTheme();

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={ruleStyles.safe}>
        <AppHeader title="Regras" eyebrow="Guia rápido" onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={ruleStyles.content}>
          {gameRegistry.map((game) => (
            <Card key={game.id} style={ruleStyles.card}>
              <View style={ruleStyles.cardHeader}>
                <GameArt source={getGameArt(game.id)} style={ruleStyles.art} />
                <View style={ruleStyles.flex}>
                  <Text style={[ruleStyles.gameTitle, { color: theme.colors.text }]}>{game.name}</Text>
                  <Text style={[ruleStyles.description, { color: theme.colors.mutedStrong }]}>{game.description}</Text>
                </View>
              </View>
              <View style={ruleStyles.chips}>
                <Chip label={`mín. ${game.minPlayers}`} icon="people-outline" />
                {game.maxPlayers ? <Chip label={`máx. ${game.maxPlayers}`} icon="person-add-outline" /> : null}
              </View>
              <View style={ruleStyles.rules}>
                {game.rules.map((rule, index) => (
                  <View key={rule} style={ruleStyles.ruleRow}>
                    <Text style={[ruleStyles.ruleNumber, { color: theme.colors.accent }]}>{index + 1}</Text>
                    <Text style={[ruleStyles.ruleText, { color: theme.colors.mutedStrong }]}>{rule}</Text>
                  </View>
                ))}
              </View>
            </Card>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const ruleStyles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { gap: spacing.sm, paddingBottom: BOTTOM_NAV_SPACE },
  card: { gap: spacing.sm },
  cardHeader: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  art: { width: 72, height: 54, borderRadius: 14 },
  flex: { flex: 1 },
  gameTitle: { ...typography.h3 },
  description: { ...typography.caption, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  rules: { gap: spacing.xs, marginTop: spacing.xs },
  ruleRow: { flexDirection: 'row', gap: spacing.sm },
  ruleNumber: { width: 22, fontFamily: fonts.display },
  ruleText: { ...typography.caption, flex: 1 },
});
