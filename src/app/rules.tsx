import { useState } from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader, AppScreen, Card, GameArt } from '../components/ui';
import { getGameArt } from '../games/art';
import { gameRegistry } from '../games/registry';
import { fonts, spacing, typography, useAppTheme } from '../styles/theme';

function playersText(min: number, max?: number) {
  return max ? `${min} a ${max} jogadores` : `${min} ou mais jogadores`;
}

export default function RulesScreen() {
  const theme = useAppTheme();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={ruleStyles.safe}>
        <AppHeader title="Regras dos jogos" eyebrow="Toque num jogo para ver" onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={ruleStyles.content}>
          {gameRegistry.map((game) => (
            <Card key={game.id} style={ruleStyles.card}>
              <Pressable
                onPress={() => setOpenId((current) => (current === game.id ? null : game.id))}
                accessibilityRole="button"
                accessibilityState={{ expanded: openId === game.id }}
                accessibilityLabel={`${game.name}. ${playersText(game.minPlayers, game.maxPlayers)}`}
                style={ruleStyles.cardHeader}
              >
                <GameArt source={getGameArt(game.id)} style={ruleStyles.art} />
                <View style={ruleStyles.flex}>
                  <Text style={[ruleStyles.gameTitle, { color: theme.colors.text }]}>{game.name}</Text>
                  <Text style={[ruleStyles.description, { color: theme.colors.mutedStrong }]}>{playersText(game.minPlayers, game.maxPlayers)}</Text>
                </View>
                <Ionicons name={openId === game.id ? 'chevron-up' : 'chevron-down'} size={20} color={theme.colors.mutedStrong} />
              </Pressable>
              {openId === game.id ? (
                <View style={ruleStyles.rules}>
                  <Text style={[ruleStyles.ruleText, { color: theme.colors.text }]}>{game.description}</Text>
                  {game.rules.map((rule, index) => (
                    <View key={rule} style={ruleStyles.ruleRow}>
                      <Text style={[ruleStyles.ruleNumber, { color: theme.colors.accentText }]}>{index + 1}</Text>
                      <Text style={[ruleStyles.ruleText, { color: theme.colors.mutedStrong }]}>{rule}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const ruleStyles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { gap: spacing.sm, paddingBottom: spacing.xl },
  card: { gap: spacing.sm },
  cardHeader: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', minHeight: 54 },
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
