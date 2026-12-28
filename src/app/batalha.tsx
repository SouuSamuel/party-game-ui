import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard } from '../components/ui';
import { ChoiceChips, CountdownBar, FinalPanel, NotEnoughPlayers, RoundBadge, Scoreboard, Stepper, PairsPicker } from '../components/game';
import { BATTLE_MIN_PLAYERS, battleModule, battleRanking, REPEATED_POINTS, tallyPoints, UNIQUE_POINTS, type BattleConfig, type BattleState, type BattleTally } from '../games/writing/battle';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useCountdown } from '../hooks/useCountdown';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { usePairs } from '../hooks/usePairs';
import { teamName } from '../games/engine/teams';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Batalha de Categorias';

export default function BattleScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(battleModule, players, 'batalha');
  const { state } = match;

  if (players.length < BATTLE_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName={NAME} minPlayers={BATTLE_MIN_PLAYERS} />
      </GameScreen>
    );
  }
  if (!state) return <Config players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow="Papel e caneta" title={NAME} art={getGameArt('batalha')} onBack={() => router.back()} />;
  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalPanel rows={battleRanking(state)} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  const current = state.rounds[state.round];
  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.round + 1} total={state.rounds.length} />
      <HighlightCard label="Letra" value={current.letter} tone="accent" />
      {state.phase === 'intro' ? (
        <>
          <Categories categories={current.categories} onSwap={category => match.dispatch({ type: 'SKIP_CATEGORY', round: state.round, category })} available={Boolean(current.reserve?.length)} />
          <AppText variant="caption">Troque uma categoria antes de começar, sem perder pontos.</AppText>
          <AppText align="center">Cada um escreve no papel uma resposta por categoria, começando com a letra. Quem terminar grita "Stop!".</AppText>
          <AppButton
            label="Valendo!"
            icon="play-outline"
            onPress={() => {
              void playSoundEffect('start');
              match.dispatch({ type: 'START', now: Date.now() });
            }}
          />
        </>
      ) : null}
      {state.phase === 'writing' ? <Writing state={state} onStop={() => match.dispatch({ type: 'STOP' })} /> : null}
      {state.phase === 'scoring' ? <Scoring state={state} onScore={(tallies) => match.dispatch({ type: 'SCORE', tallies })} /> : null}
      {state.phase === 'reveal' ? (
        <>
          <Scoreboard rows={battleRanking(state)} gained={state.gained} />
          <AppButton label={state.round + 1 >= state.rounds.length ? 'Ver resultado final' : 'Próxima letra'} icon="arrow-forward-outline" onPress={() => match.dispatch({ type: 'NEXT' })} />
        </>
      ) : null}
    </GameScreen>
  );
}

function Categories({ categories, onSwap, available }: { categories: string[]; onSwap?: (category: string) => void; available?: boolean }) {
  return (
    <Card style={styles.section}>
      {categories.map((category, index) => (
        <View key={category} style={{flexDirection: 'row', alignItems: 'center', gap: 8}}><AppText variant="subtitle" style={{flex: 1}}>{`${index + 1}. ${category}`}</AppText>{onSwap ? <AppButton label="Trocar" variant="ghost" disabled={!available} onPress={() => onSwap(category)} /> : null}</View>
      ))}
    </Card>
  );
}

function Writing({ state, onStop }: { state: BattleState; onStop: () => void }) {
  const left = useCountdown(state.endsAt, () => {
    void playSoundEffect('timeUp');
    void hapticSuccess();
    onStop();
  });
  return (
    <>
      {state.endsAt ? <CountdownBar secondsLeft={left} total={state.config.seconds} endsAt={state.endsAt} /> : null}
      <Categories categories={state.rounds[state.round].categories} />
      <AppButton
        label="STOP!"
        icon="hand-left-outline"
        variant="danger"
        onPress={() => {
          void playSoundEffect('select');
          onStop();
        }}
      />
    </>
  );
}

function Scoring({ state, onScore }: { state: BattleState; onScore: (tallies: Record<string, BattleTally>) => void }) {
  const max = state.rounds[state.round].categories.length;
  const [tallies, setTallies] = useState<Record<string, BattleTally>>(() => Object.fromEntries(state.players.map((player) => [player, { unique: 0, repeated: 0 }])));
  useEffect(() => {
    void hapticSuccess();
  }, []);
  const update = (player: string, field: keyof BattleTally, value: number) =>
    setTallies((current) => {
      const tally = { ...current[player], [field]: value };
      if (tally.unique + tally.repeated > max) return current;
      return { ...current, [player]: tally };
    });
  return (
    <>
      <AppText align="center">{`Leiam as respostas em voz alta. Resposta só sua vale ${UNIQUE_POINTS}, repetida com alguém vale ${REPEATED_POINTS}, em branco ou inválida vale 0. O grupo decide o que vale.`}</AppText>
      {state.players.map((player) => (
        <Card key={player} style={styles.section}>
          <View style={styles.rowBetween}>
            <AppText variant="subtitle">{player}</AppText>
            <Chip label={`${tallyPoints(tallies[player])} pts`} selected />
          </View>
          <Stepper label="Só minhas" value={tallies[player].unique} onChange={(value) => update(player, 'unique', value)} max={max} />
          <Stepper label="Repetidas" value={tallies[player].repeated} onChange={(value) => update(player, 'repeated', value)} max={max} />
        </Card>
      ))}
      <AppButton label="Somar pontos" icon="calculator-outline" onPress={() => onScore(tallies)} />
    </>
  );
}

function Config({ players, onStart }: { players: readonly string[]; onStart: (config: BattleConfig, units?: string[]) => void }) {
  const pairs = usePairs(players);
  const [level, setLevel] = useState("Leve");
  const [rounds, setRounds] = useState(5);
  const [categoriesPerRound, setPer] = useState(6);
  const [seconds, setSeconds] = useState(90);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('batalha')} onBack={() => router.back()} />
      <AppText align="center">Cada jogador precisa de papel e caneta (ou do bloco de notas do próprio celular).</AppText>
      <ChoiceChips label="Dificuldade" options={["Leve", "Tudo misturado"]} value={level} onChange={setLevel} />
      <AppText variant="caption">No leve, letras comuns e temas do dia a dia. Combinem antes se apelidos e marcas valem.</AppText>
      <ChoiceChips label="Rodadas" options={[3, 5, 8] as const} value={rounds as 3 | 5 | 8} onChange={setRounds} />
      <ChoiceChips label="Categorias por rodada" options={[5, 6, 8] as const} value={categoriesPerRound as 5 | 6 | 8} onChange={setPer} />
      <ChoiceChips label="Tempo" options={[0, 60, 90, 120] as const} value={seconds as 0 | 60 | 90 | 120} onChange={setSeconds} format={(value) => (value === 0 ? 'Até alguém dar Stop' : `${value} s`)} />
      <PairsPicker
        mode={pairs.mode}
        onModeChange={pairs.setMode}
        teams={pairs.teams}
        onShuffle={pairs.shuffle}
        canPair={pairs.canPair}
        hint="Cada dupla escreve junto, numa folha só. Os pontos vão para a dupla."
      />
      <AppButton label="Começar partida" icon="play-outline" onPress={() => onStart({ simple: level === "Leve", rounds, categoriesPerRound, seconds }, pairs.activeTeams?.map(teamName))} />
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }
});
