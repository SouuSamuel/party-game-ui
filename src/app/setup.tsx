import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton, AppText, Card, Chip, GameArt, GameScreen } from '../components/ui';
import { PlayerSheet, PlayerSummary } from '../components/PlayerSheet';
import { getGameArt } from '../games/art';
import { gameSections, getGameById, validateGamePlayers } from '../games/registry';
import { playersParam } from '../games/players';
import { usePlayerRoster } from '../hooks/usePlayerRoster';
import { fonts, radii, spacing, useAppTheme } from '../styles/theme';

/** Shared setup for every game whose registry entry has setupRoute '/setup'. */
export default function SetupScreen() {
  const theme = useAppTheme();
  const { modeId } = useLocalSearchParams();
  const game = useMemo(() => getGameById(modeId), [modeId]);
  const { players, setPlayers } = usePlayerRoster();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState('');

  function start() {
    const problem = validateGamePlayers(game, players);
    if (problem) {
      setError(problem);
      // Not enough names: open the list right away instead of only showing the message.
      if (players.length < game.minPlayers) setSheetOpen(true);
      return;
    }
    setError('');
    router.push({ pathname: game.playRoute, params: { players: playersParam(players) } });
  }

  const limits = game.maxPlayers ? `${game.minPlayers} a ${game.maxPlayers} jogadores` : `Mínimo de ${game.minPlayers} jogadores`;

  return (
    <GameScreen>
      <View style={styles.hero}>
        <GameArt source={getGameArt(game.id)} style={styles.heroArt} />
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          hitSlop={6}
          style={[styles.back, { backgroundColor: 'rgba(14,16,21,0.6)' }]}
        >
          <Ionicons name="chevron-back" size={22} color={theme.colors.text} />
        </Pressable>
      </View>
      <View style={styles.intro}>
        <AppText variant="eyebrow">{gameSections.find((item) => item.id === game.section)?.title ?? 'Preparar partida'}</AppText>
        <AppText variant="title">{game.name}</AppText>
        <AppText>{game.description}</AppText>
      </View>

      <Card style={styles.section}>
        <AppText variant="subtitle">Como funciona?</AppText>
        {game.rules.map((rule, index) => (
          <View key={index} style={styles.ruleRow}>
            <View style={[styles.ruleNumber, { backgroundColor: theme.colors.accentSoft }]}>
              <AppText variant="caption" tone="accent" style={styles.ruleNumberText}>
                {index + 1}
              </AppText>
            </View>
            <AppText style={styles.flex}>{rule}</AppText>
          </View>
        ))}
        <Chip label={limits} icon="people-outline" />
      </Card>

      <Card style={styles.section}>
        <View style={styles.rowBetween}>
          <AppText variant="subtitle">Jogadores</AppText>
          {players.length > 0 ? <Chip label={String(players.length)} selected /> : null}
        </View>
        <PlayerSummary
          players={players}
          onPress={() => {
            setError('');
            setSheetOpen(true);
          }}
        />
      </Card>

      {error ? (
        <AppText tone="danger" align="center" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <AppButton label="Começar" icon="play-outline" onPress={start} />
      <PlayerSheet
        visible={sheetOpen}
        players={players}
        onChange={(next) => {
          setPlayers(next);
          setError('');
        }}
        onClose={() => setSheetOpen(false)}
        hint={limits}
      />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  ruleRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  hero: { borderRadius: radii.lg, overflow: 'hidden' },
  heroArt: { borderRadius: 0 },
  back: { position: 'absolute', top: spacing.sm, left: spacing.sm, width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  intro: { gap: 6 },
  ruleNumber: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ruleNumberText: { fontFamily: fonts.display },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { fontFamily: fonts.bold }
});
