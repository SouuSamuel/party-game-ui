import { router, usePathname } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useDiscovery } from '../hooks/useDiscovery';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useOnlineMatch } from '../online/match/OnlineMatchContext';
import { gameRegistry } from '../games/registry';
import { similarGames } from '../games/discovery';
import type { GameId } from '../games/types';
import { GameCard } from './home';
import { AppButton, AppText, Card } from './ui';
import { spacing } from '../styles/theme';

/** A local recommendation opens the ordinary setup (saved roster stays editable).
 * Online recommendations do not create local matches or change the room for other players.
 */
export function SimilarGames({ gameId, playerCount, onlineMode, showBack = true }: { gameId?: GameId; playerCount?: number; onlineMode?: boolean; showBack?: boolean } = {}) {
  const path = usePathname();
  const online = useOnlineMatch();
  const players = useGamePlayers();
  const { filter } = useDiscovery();
  const id = gameId ?? online?.match.gameId ?? gameRegistry.find(game => game.playRoute === path)?.id;
  const isOnline = onlineMode ?? Boolean(online);
  const count = playerCount ?? players.length;
  if (!id) return null;
  const suggestions = similarGames(id, count || null, isOnline ? 'online' : 'local', isOnline ? null : filter);
  if (!suggestions.length) return null;
  return <Card style={styles.section}>
    <AppText variant="subtitle">Que tal jogar também?</AppText>
    {isOnline ? <>
      {suggestions.map(game => <AppText key={game.id}>{game.name}</AppText>)}
      <AppText variant="caption">O anfitrião escolhe o próximo jogo na Sala da Galera.</AppText>
      {showBack ? <AppButton label="Voltar à sala" icon="arrow-back-outline" variant="secondary" onPress={() => router.back()} /> : null}
    </> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {suggestions.map(game => <GameCard key={game.id} game={game} width={140} />)}
    </ScrollView>}
  </Card>;
}
const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
});
