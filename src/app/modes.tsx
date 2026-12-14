import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader, AppScreen, Card, Chip } from '../components/ui';
import { gameRegistry, gameSections } from '../games/registry';
import { spacing, typography, useAppTheme } from '../styles/theme';

export default function ModesScreen() {
  const theme = useAppTheme();

  return (
    <AppScreen variant="soft">
      <SafeAreaView style={gameStyles.safe}>
        <AppHeader eyebrow="Escolha um jogo" title="Modos do GroupGames" onBack={() => router.back()} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={gameStyles.list}>
          {gameSections.map((section) => (
            <View key={section.id} style={gameStyles.sectionBlock}>
              <Text style={[gameStyles.sectionTitle, { color: theme.colors.text }]}>{section.title}</Text>
              <Text style={[gameStyles.cardDescription, { color: theme.colors.mutedStrong }]}>{section.description}</Text>
          {gameRegistry.filter((game) => game.section === section.id && game.supportsLocal && game.status !== 'planned').map((game) => (
            <Pressable
              key={game.id}
              onPress={() => {
                if (game.setupRoute === '/setup') {
                  router.push({ pathname: '/setup', params: { modeId: game.id } });
                  return;
                }
                router.push(game.setupRoute);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${game.name}. ${game.description}`}
              style={({ pressed }) => [pressed && gameStyles.pressed]}
            >
              <Card style={gameStyles.card}>
                <View style={[gameStyles.iconBox, { backgroundColor: `${game.color}1F` }]}>
                  <Ionicons name={game.icon} size={25} color={game.color} />
                </View>
                <View style={gameStyles.cardContent}>
                  <View style={gameStyles.cardTop}>
                    <Text style={[gameStyles.cardTitle, { color: theme.colors.text }]}>{game.name}</Text>
                    {game.status === 'beta' ? <Chip label="Beta" selected /> : null}
                  </View>
                  <Text style={[gameStyles.cardDescription, { color: theme.colors.mutedStrong }]}>{game.description}</Text>
                  <View style={gameStyles.metaRow}>
                    <Chip label={`mín. ${game.minPlayers}`} icon="people-outline" />
                    {game.maxPlayers ? <Chip label={`máx. ${game.maxPlayers}`} icon="person-add-outline" /> : null}
                    {game.supportsOnline ? <Chip label="Online" icon="globe-outline" /> : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={22} color={theme.colors.muted} />
              </Card>
            </Pressable>
          ))}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppScreen>
  );
}

const gameStyles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  list: { paddingBottom: spacing.xl, gap: spacing.sm },
  sectionBlock: { gap: spacing.sm, marginBottom: spacing.md },
  sectionTitle: { ...typography.h2 },
  pressed: { transform: [{ scale: 0.99 }], opacity: 0.9 },
  card: { minHeight: 132, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cardContent: { flex: 1, gap: spacing.xs },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { ...typography.h3 },
  cardDescription: { ...typography.caption },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 2 },
});
