import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, OptionButton } from '../components/ui';
import { ChoiceChips, FinalPanel, NotEnoughPlayers, PassPhoneCard, RoundBadge, Scoreboard, PairsPicker } from '../components/game';
import { challengeCategories, type ChallengeCategoryId } from '../games/quiz/categories';
import { PERFECT_BONUS, RANKING_MIN_PLAYERS, rankingModule, rankingRanking, type RankingConfig, type RankingState } from '../games/ranking/state';
import { parsePlayersParam } from '../games/players';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { teamName } from '../games/engine/teams';
import { radii, spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Ranking Impossível';

export default function RankingScreen() {
  const params = useLocalSearchParams();
  const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
  const match = useLocalMatch(rankingModule, players);
  const { state } = match;

  if (players.length < RANKING_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={RANKING_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow="Coloque em ordem" title={NAME} art={getGameArt('ranking')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={rankingRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const current = state.rounds[state.round];
  if (state.phase === 'handoff') {
    const player = state.players[state.turn];
    return (
      <GameScreen center>
        <RoundBadge round={state.round + 1} total={state.rounds.length} label={`Vez ${state.turn + 1} de ${state.players.length}`} />
        <PassPhoneCard playerName={player} instruction={player.includes(' & ') ? 'Montem a ordem juntos, em segredo.' : 'Monte sua ordem em segredo.'} actionLabel={player.includes(' & ') ? 'Somos nós, mostrar' : `Sou ${player}, mostrar`} onReady={() => match.dispatch({ type: 'READY' })} />
      </GameScreen>
    );
  }

  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.round + 1} total={state.rounds.length} label={challengeCategories.find((category) => category.id === current.set.category)?.name} />
      <Card style={styles.prompt}>
        <AppText variant="eyebrow" align="center">
          Critério
        </AppText>
        <AppText variant="title" align="center">
          {current.set.criterion}
        </AppText>
      </Card>
      {state.phase === 'intro' ? (
        <>
          <AppText align="center">{`Cada um ordena os 5 itens em segredo. 1 ponto por posição certa, +${PERFECT_BONUS} se acertar tudo.`}</AppText>
          <AppButton label="Começar" icon="play-outline" onPress={() => match.dispatch({ type: 'START' })} />
        </>
      ) : null}
      {state.phase === 'order' ? <OrderPicker key={`${state.round}-${state.turn}`} state={state} onSubmit={(order) => match.dispatch({ type: 'SUBMIT', order })} /> : null}
      {state.phase === 'reveal' ? <Reveal state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function OrderPicker({ state, onSubmit }: { state: RankingState; onSubmit: (order: number[]) => void }) {
  const { colors } = useAppTheme();
  const current = state.rounds[state.round];
  const [picked, setPicked] = useState<number[]>([]);
  const player = state.players[state.turn];
  const done = picked.length === current.set.items.length;

  return (
    <>
      <AppText variant="subtitle">{`${player}, toque na ordem certa (1º primeiro)`}</AppText>
      <View style={styles.list}>
        {picked.map((index, position) => (
          <View key={index} style={[styles.picked, { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
            <AppText variant="subtitle" tone="accent">{`${position + 1}º`}</AppText>
            <AppText variant="subtitle" style={styles.flex}>
              {current.set.items[index].label}
            </AppText>
          </View>
        ))}
      </View>
      {current.shown
        .filter((index) => !picked.includes(index))
        .map((index) => (
          <OptionButton
            key={index}
            label={current.set.items[index].label}
            icon="add-circle-outline"
            onPress={() => {
              void hapticTap();
              setPicked((list) => [...list, index]);
            }}
          />
        ))}
      <View style={styles.row}>
        <AppButton label="Desfazer" icon="arrow-undo-outline" variant="secondary" disabled={picked.length === 0} onPress={() => setPicked((list) => list.slice(0, -1))} style={styles.flex} />
        <AppButton label="Confirmar" icon="checkmark-outline" disabled={!done} onPress={() => onSubmit(picked)} style={styles.flex} />
      </View>
    </>
  );
}

function Reveal({ state, onNext }: { state: RankingState; onNext: () => void }) {
  const { colors } = useAppTheme();
  const current = state.rounds[state.round];
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('roundEnd');
  }, [state.round]);
  const isLast = state.round + 1 >= state.rounds.length;
  return (
    <>
      <Card style={styles.section}>
        <AppText variant="subtitle">Ordem certa</AppText>
        {current.set.items.map((item, position) => (
          <View key={item.label} style={[styles.picked, { borderColor: colors.success, backgroundColor: colors.successSoft }]}>
            <AppText variant="subtitle" tone="success">{`${position + 1}º`}</AppText>
            <AppText variant="subtitle" style={styles.flex}>
              {item.label}
            </AppText>
            <AppText variant="caption">{item.detail}</AppText>
          </View>
        ))}
      </Card>
      <Card style={styles.section}>
        <AppText variant="subtitle">Pontos da rodada</AppText>
        <View style={styles.chips}>
          {state.players.map((player) => (
            <Chip key={player} label={`${player}: ${state.gained[player] ?? 0}`} selected={(state.gained[player] ?? 0) >= current.set.items.length} />
          ))}
        </View>
      </Card>
      <Scoreboard rows={rankingRanking(state)} gained={state.gained} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima rodada'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: RankingConfig, units?: string[]) => void }) {
  const pairs = usePairs(players);
  const [rounds, setRounds] = useState(6);
  const [categories, setCategories] = useState<ChallengeCategoryId[]>([]);
  const toggle = (id: ChallengeCategoryId) => setCategories((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('ranking')} onBack={() => router.back()} />
      <ChoiceChips label="Rodadas" options={[4, 6, 8, 10] as const} value={rounds as 4 | 6 | 8 | 10} onChange={setRounds} />
      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        <AppText variant="caption">Nenhuma marcada = todas.</AppText>
        <View style={styles.chips}>
          <Chip label="Todas" selected={categories.length === 0} onPress={() => setCategories([])} />
          {challengeCategories.map((category) => (
            <Chip key={category.id} label={category.name} selected={categories.includes(category.id)} onPress={() => toggle(category.id)} />
          ))}
        </View>
      </Card>
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Cada dupla monta a ordem junto, em segredo das outras. Os pontos vão para a dupla."
      />
      <AppButton label="Começar" icon="play-outline" onPress={() => onStart({ rounds, categories }, pairs.activeTeams?.map(teamName))} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  prompt: { gap: spacing.xs, paddingVertical: spacing.lg },
  list: { gap: spacing.xs },
  picked: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, padding: spacing.sm }
});
