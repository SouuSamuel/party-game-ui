import { SimilarGames } from '../components/SimilarGames';
import { useOnlineMatch } from '../online/match/OnlineMatchContext';
import { NotEnoughPlayers } from '../components/game';
import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppButton, AppHeader, AppText, Card, Chip, EmptyState, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { PassPhoneCard, Podium, ResultBars, RoundBadge, Scoreboard } from '../components/game';
import { mostLikelyCategories, type MostLikelyCategoryId } from '../games/most-likely/content';
import {
  currentPrompt,
  currentVoter,
  finalRanking,
  MOST_LIKELY_MIN_PLAYERS,
  MOST_LIKELY_ROUND_OPTIONS,
  mostLikelyModule,
  mostVotedOverall,
  voteOptions,
  type MostLikelyMode,
  type MostLikelyState
} from '../games/most-likely/state';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

export default function MostLikelyScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(mostLikelyModule, players, 'mais-provavel');
  const { state } = match;

  if (players.length < MOST_LIKELY_MIN_PLAYERS) {
    return (
      <GameScreen center>
        <NotEnoughPlayers gameName="Quem é Mais Provável?" gameId="mais-provavel" minPlayers={MOST_LIKELY_MIN_PLAYERS} />
      </GameScreen>
    );
  }

  if (!state) return <ConfigStep onStart={match.start} />;

  const header = <AppHeader eyebrow={state.config.mode === 'quick' ? 'Modo rápido' : 'Votação secreta'} title="Quem é Mais Provável?" art={getGameArt('mais-provavel')} onBack={() => router.back()} />;

  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalStep state={state} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  if (state.phase === 'handoff') {
    return (
      <GameScreen center>
        <RoundBadge round={state.round + 1} total={state.prompts.length} label={`Voto ${state.voterIndex + 1} de ${state.players.length}`} />
        <PassPhoneCard
          playerName={currentVoter(state)}
          instruction="Vote em segredo. Os outros não podem olhar a tela."
          actionLabel={`Sou ${currentVoter(state)}, votar`}
          onReady={() => match.dispatch({ type: 'READY' })}
        />
      </GameScreen>
    );
  }

  return (
    <GameScreen>
      {header}
      <RoundBadge round={state.round + 1} total={state.prompts.length} label={mostLikelyCategories.find((category) => category.id === currentPrompt(state)?.category)?.name} />
      <PromptCard text={currentPrompt(state)?.text ?? ''} />
      {state.phase === 'intro' ? <IntroStep key={currentPrompt(state)?.id} state={state} onNext={() => match.dispatch({ type: 'START_VOTING' })} /> : null}
      {state.phase === 'vote' ? <VoteStep state={state} onVote={(target) => match.dispatch({ type: 'VOTE', target })} /> : null}
      {state.phase === 'intro' && state.reserve?.length ? <AppButton label="Pular pergunta" variant="ghost" onPress={() => match.dispatch({ type: "SKIP" })} /> : null}
      {state.phase === 'reveal' ? <RevealStep state={state} onNext={() => match.dispatch({ type: 'NEXT' })} /> : null}
    </GameScreen>
  );
}

function PromptCard({ text }: { text: string }) {
  return (
    <Card style={styles.prompt}>
      <AppText variant="eyebrow" align="center">
        Quem é mais provável de...
      </AppText>
      <AppText variant="title" align="center">
        {`${text}?`}
      </AppText>
    </Card>
  );
}

function ConfigStep({ onStart }: { onStart: (config: { rounds: number; mode: MostLikelyMode; categories: MostLikelyCategoryId[] }) => void }) {
  const online = useOnlineMatch();
  const [mode, setMode] = useState<MostLikelyMode>(online ? 'secret' : 'quick');
  const [rounds, setRounds] = useState<number>(10);
  const [categories, setCategories] = useState<MostLikelyCategoryId[]>(mostLikelyCategories.map((category) => category.id));

  function toggleCategory(id: MostLikelyCategoryId) {
    setCategories((current) => {
      if (current.includes(id)) return current.length === 1 ? current : current.filter((item) => item !== id);
      return [...current, id];
    });
  }

  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title="Quem é Mais Provável?" art={getGameArt('mais-provavel')} onBack={() => router.back()} />

      <Card style={styles.section}>
        <AppText variant="subtitle">Modo</AppText>
        <OptionButton
          label="Votação secreta"
          description="Cada um vota em segredo, na sua vez. Quem votar com a maioria ganha 1 ponto."
          icon="lock-closed-outline"
          selected={mode === 'secret'}
          onPress={() => setMode('secret')}
        />
        <OptionButton
          label="Aponta no 3"
          description="Leiam a pergunta e apontem juntos após a contagem. Vale contar o motivo. Sem placar."
          icon="flash-outline"
          selected={mode === 'quick'}
          onPress={() => setMode('quick')}
        />
      </Card>

      <Card style={styles.section}>
        <AppText variant="subtitle">Rodadas</AppText>
        <View style={styles.chips}>
          {MOST_LIKELY_ROUND_OPTIONS.map((option) => (
            <Chip key={option} label={String(option)} selected={rounds === option} onPress={() => setRounds(option)} />
          ))}
        </View>
      </Card>

      <Card style={styles.section}>
        <AppText variant="subtitle">Categorias</AppText>
        <AppText variant="caption">Toque para ligar ou desligar. Pelo menos uma fica ativa.</AppText>
        {mostLikelyCategories.map((category) => (
          <OptionButton
            key={category.id}
            label={category.name}
            description={category.description}
            selected={categories.includes(category.id)}
            onPress={() => toggleCategory(category.id)}
          />
        ))}
      </Card>

      <AppButton
        label="Começar partida"
        icon="play-outline"
        onPress={() => {
          void playSoundEffect('start');
          onStart({ mode, rounds, categories });
        }}
      />
    </GameScreen>
  );
}

function IntroStep({ state, onNext }: { state: MostLikelyState; onNext: () => void }) {
  const online = useOnlineMatch();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!count || count >= 4) return;
    const timer = setTimeout(() => setCount(count + 1), 750);
    return () => clearTimeout(timer);
  }, [count]);
  if (state.config.mode === 'quick') {
    const isLast = state.round + 1 >= state.prompts.length;
    return (
      <>
        {online ? <AppText align="center">Contem até 3 em voz alta e apontem juntos!</AppText> : count === 0 ?
          <AppButton label="Contar até 3" onPress={() => setCount(1)} /> :
          <HighlightCard label="Todo mundo junto" value={count === 4 ? "Apontem!" : String(count)} />}
        {count === 4 ? <AppText align="center">Quem quiser, conte em dez segundos o que imaginou!</AppText> : null}
        {online || count === 4 ? <AppButton label={isLast ? "Terminar" : "Próxima pergunta"} icon="arrow-forward-outline" onPress={onNext} /> : null}
      </>
    );
  }
  return (
    <>
      <AppText align="center">Leia em voz alta. Depois cada um vota em segredo, na ordem da lista.</AppText>
      <AppButton label="Começar votação" icon="lock-closed-outline" onPress={onNext} />
    </>
  );
}

function VoteStep({ state, onVote }: { state: MostLikelyState; onVote: (target: string) => void }) {
  const voter = currentVoter(state);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{`${voter}, escolha alguém`}</AppText>
      <AppText variant="caption">Não vale votar em si mesmo.</AppText>
      {voteOptions(state).map((player) => (
        <OptionButton
          key={player}
          label={player}
          icon="person-outline"
          onPress={() => {
            void hapticTap();
            onVote(player);
          }}
        />
      ))}
    </Card>
  );
}

function RevealStep({ state, onNext }: { state: MostLikelyState; onNext: () => void }) {
  const result = state.history[state.history.length - 1];

  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('reveal');
  }, [state.round]);

  if (!result) return null;
  const isLast = state.round + 1 >= state.prompts.length;
  const rows = [...state.players]
    .sort((a, b) => (result.counts[b] ?? 0) - (result.counts[a] ?? 0))
    .map((player) => ({ id: player, label: player, value: result.counts[player] ?? 0, highlight: result.leaders.includes(player) }));
  const gained = Object.fromEntries(result.matchedMajority.map((player) => [player, 1]));

  return (
    <>
      <HighlightCard label={result.leaders.length > 1 ? 'Empate! O grupo escolheu' : 'O grupo escolheu'} value={joinNames(result.leaders)} tone="accent" />
      <Card style={styles.section}>
        <AppText variant="subtitle">Votos</AppText>
        <ResultBars rows={rows} />
      </Card>
      <Scoreboard rows={finalRanking(state)} gained={gained} title={result.matchedMajority.length > 0 ? 'Placar (+1 para quem votou com a maioria)' : 'Placar'} />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próxima rodada'} icon="arrow-forward-outline" onPress={onNext} />
    </>
  );
}

function FinalStep({ state, onPlayAgain, onChangeSettings }: { state: MostLikelyState; onPlayAgain: () => void; onChangeSettings: () => void }) {
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('victory');
  }, []);

  const buttons = (
    <>
      <AppButton label="Jogar de novo" icon="refresh-outline" onPress={onPlayAgain} />
      <AppButton label="Alterar regras" icon="options-outline" variant="secondary" onPress={onChangeSettings} />
      <SimilarGames />
      <AppButton label="Sair" icon="exit-outline" variant="ghost" onPress={() => router.back()} />
    </>
  );

  if (state.config.mode === 'quick') {
    return (
      <>
        <HighlightCard label="Fim das perguntas" value={`${state.prompts.length} rodadas`} />
        {buttons}
      </>
    );
  }

  const rows = finalRanking(state);
  const mostVoted = mostVotedOverall(state);
  return (
    <>
      <AppText variant="title" align="center">
        Fim de jogo
      </AppText>
      <AppText align="center">Quem mais pensou igual ao grupo:</AppText>
      <Podium rows={rows} />
      {mostVoted.players.length > 0 ? (
        <HighlightCard label="Mais votado da noite" value={joinNames(mostVoted.players)}>
          <AppText variant="caption" align="center">{`${mostVoted.votes} votos no total`}</AppText>
        </HighlightCard>
      ) : null}
      <Scoreboard rows={rows} title="Placar final" />
      {buttons}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  prompt: { gap: spacing.xs, paddingVertical: spacing.lg }
});
