import { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, TextField } from '../components/ui';
import { getGameById, validateGamePlayers } from '../games/registry';
import { hasPlayerName, playersParam } from '../games/players';
import { usePlayerRoster } from '../hooks/usePlayerRoster';
import { radii, spacing, useAppTheme } from '../styles/theme';

/** Shared setup for every game whose registry entry has setupRoute '/setup'. */
export default function SetupScreen() {
  const theme = useAppTheme();
  const { modeId } = useLocalSearchParams();
  const game = useMemo(() => getGameById(modeId), [modeId]);
  const { players, setPlayers } = usePlayerRoster();
  const [playerName, setPlayerName] = useState('');
  const [error, setError] = useState('');

  function addPlayer() {
    const cleanName = playerName.trim();
    if (!cleanName) return;
    if (hasPlayerName(players, cleanName)) {
      setError(`"${cleanName}" já está na lista.`);
      return;
    }
    setPlayers((current) => [...current, cleanName]);
    setPlayerName('');
    setError('');
  }

  function removePlayer(index: number) {
    setPlayers((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setError('');
  }

  function start() {
    const problem = validateGamePlayers(game, players);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    router.push({ pathname: game.playRoute, params: { players: playersParam(players) } });
  }

  const limits = game.maxPlayers ? `${game.minPlayers} a ${game.maxPlayers} jogadores` : `Mínimo de ${game.minPlayers} jogadores`;

  return (
    <GameScreen keyboard>
      <AppHeader eyebrow="Preparar partida" title={game.name} icon={game.icon} onBack={() => router.back()} />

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
          <Chip label={String(players.length)} selected />
        </View>
        <AppText variant="caption">A lista fica salva e vale para todos os jogos.</AppText>
        <TextField
          value={playerName}
          onChangeText={setPlayerName}
          placeholder="Nome do jogador"
          returnKeyType="done"
          onSubmitEditing={addPlayer}
          blurOnSubmit={false}
          accessibilityLabel="Nome do jogador"
        />
        <AppButton label="Adicionar jogador" icon="person-add-outline" variant="secondary" onPress={addPlayer} />

        {players.length === 0 ? (
          <AppText variant="caption" align="center" style={styles.empty}>
            Adicione os nomes para começar a rodada.
          </AppText>
        ) : (
          <View style={styles.playerList}>
            {players.map((player, index) => (
              <View key={`${player}-${index}`} style={[styles.playerRow, { borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceStrong }]}>
                <View style={[styles.avatar, { backgroundColor: theme.colors.accent }]}>
                  <AppText variant="subtitle" style={{ color: theme.colors.onAccent }}>
                    {player[0]?.toUpperCase()}
                  </AppText>
                </View>
                <AppText variant="subtitle" style={styles.flex}>
                  {player}
                </AppText>
                <Pressable
                  onPress={() => removePlayer(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remover ${player}`}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle-outline" size={26} color={theme.colors.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {players.length > 0 ? <AppButton label="Limpar lista" icon="trash-outline" variant="ghost" onPress={() => setPlayers([])} /> : null}
      </Card>

      {error ? (
        <AppText tone="danger" align="center" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <AppButton label="Começar" icon="play-outline" onPress={start} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  ruleRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  ruleNumber: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  ruleNumberText: { fontWeight: '900' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  empty: { paddingVertical: spacing.md },
  playerList: { gap: spacing.xs },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm
  },
  avatar: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  error: { fontWeight: '800' }
});
