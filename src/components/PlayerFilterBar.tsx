import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Chip } from './ui';
import { useDiscovery } from '../hooks/useDiscovery';
import { spacing, useAppTheme } from '../styles/theme';

/** A browsing preference, not a requirement or a change to the roster. */
export function PlayerFilterBar() {
  const { filter, setFilter } = useDiscovery();
  const { colors } = useAppTheme();
  return <View style={styles.block}>
    <View style={styles.heading}>
      <Ionicons name="people-outline" size={18} color={colors.mutedStrong} />
      <AppText variant="subtitle">Quantos vão jogar?</AppText>
      <AppText variant="caption">Opcional</AppText>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      <Chip label="Todos" selected={filter === null} onPress={() => setFilter(null)} />
      {Array.from({ length: 24 }, (_, i) => i + 1).map(count =>
        <Chip key={count} label={String(count)} selected={filter === count} onPress={() => setFilter(filter === count ? null : count)} />
      )}
    </ScrollView>
    {filter !== null ? <View style={styles.heading}><AppText variant="caption">Mostrando jogos para {filter} {filter === 1 ? 'jogador' : 'jogadores'}.</AppText><Pressable accessibilityRole="button" onPress={() => setFilter(null)} hitSlop={8}><AppText variant="caption" tone="accent">Limpar filtro</AppText></Pressable></View> : null}
  </View>;
}
const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  chips: { gap: spacing.xs },
});
