import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { FinalPanel, ResultBars, RoundBadge } from '../components/game';
import { PerfectCelebration } from '../components/PerfectCelebration';
import { buildStats, buildUniverses, type BuildCharacter, type BuildUniverse } from '../games/build-hero/content';
import { buildCharacterImages, SHOW_CHARACTER_IMAGES } from '../games/build-hero/images';
import {
  BUILD_MAX_TOTAL,
  BUILD_REROLL_OPTIONS,
  BUILD_SLOT_COUNT,
  buildHeroModule,
  buildTotal,
  currentChooser,
  currentRound,
  currentTeam,
  finalRanking,
  isPerfectBuild,
  revealedTeam,
  type BuildConfig,
  type BuildSlots,
  type BuildState,
  type BuildTeamSize
} from '../games/build-hero/state';
import { groupUp, randomPairs, teamName } from '../games/engine/teams';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Monte o Personagem';

const TEAM_MODES: readonly { size: BuildTeamSize; label: string; group: string }[] = [
  { size: 1, label: 'Solo', group: 'Jogador' },
  { size: 2, label: 'Dupla', group: 'Dupla' },
  { size: 3, label: 'Trio', group: 'Trio' },
  { size: 4, label: 'Quarteto', group: 'Quarteto' }
];

function universeName(id: BuildUniverse) {
  return buildUniverses.find((universe) => universe.id === id)?.name ?? '';
}

export default function BuildHeroScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(buildHeroModule, players);
  const { state } = match;

  if (!state) return <ConfigStep players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow={universeName(state.config.universe)} title={NAME} art={getGameArt('monte-personagem')} onBack={() => router.back()} />;

  if (state.phase === 'final') {
    return (
      <GameScreen>
        {header}
        <FinalStep state={state} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

  if (state.phase === 'reveal') {
    return (
      <GameScreen>
        {header}
        <RevealStep state={state} onNext={() => match.dispatch({ type: 'NEXT' })} />
      </GameScreen>
    );
  }

  const team = currentTeam(state);
  const solo = state.config.teams.every((members) => members.length === 1);
  return (
    <GameScreen>
      {header}
      <RoundBadge round={currentRound(state) + 1} total={BUILD_SLOT_COUNT} label={`Vez de ${team}`} />
      {!solo ? <AppText align="center">{`Quem escolhe agora: ${currentChooser(state)}`}</AppText> : null}
      {state.phase === 'spin' ? (
        <SpinStep state={state} onSpin={() => match.dispatch({ type: 'SPIN' })} />
      ) : (
        <PlaceStep state={state} onPlace={(stat) => match.dispatch({ type: 'PLACE', stat })} onReroll={() => match.dispatch({ type: 'REROLL' })} />
      )}
    </GameScreen>
  );
}

function ConfigStep({ players, onStart }: { players: string[]; onStart: (config: BuildConfig, units: readonly string[]) => void }) {
  const [universe, setUniverse] = useState<BuildUniverse>('animes');
  const [size, setSize] = useState<BuildTeamSize>(1);
  const [rerolls, setRerolls] = useState<number>(1);
  const [drawn, setDrawn] = useState<{ size: BuildTeamSize; teams: string[][] }>();
  const activeSize: BuildTeamSize = players.length >= size ? size : 1;
  const teams = useMemo(() => {
    if (activeSize === 1) return players.map((player) => [player]);
    if (drawn && drawn.size === activeSize) return drawn.teams;
    return groupUp(players, activeSize);
  }, [activeSize, drawn, players]);
  const mode = TEAM_MODES.find((item) => item.size === activeSize) ?? TEAM_MODES[0];

  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('monte-personagem')} onBack={() => router.back()} />

      <Card style={styles.section}>
        <AppText variant="subtitle">Universo</AppText>
        {buildUniverses.map((item) => (
          <OptionButton
            key={item.id}
            label={item.name}
            description={item.description}
            icon={item.id === 'animes' ? 'flame-outline' : 'flash-outline'}
            selected={universe === item.id}
            onPress={() => setUniverse(item.id)}
          />
        ))}
      </Card>

      <Card style={styles.section}>
        <AppText variant="subtitle">Como jogar</AppText>
        <View style={styles.chips}>
          {TEAM_MODES.map((item) => (
            <Chip
              key={item.size}
              label={item.label}
              icon={item.size === 1 ? 'person-outline' : 'people-outline'}
              selected={activeSize === item.size}
              onPress={() => (players.length >= item.size ? setSize(item.size) : undefined)}
            />
          ))}
        </View>
        {activeSize === 1 ? (
          <AppText variant="caption">Cada um monta o seu personagem. Dá para jogar até sozinho, só para ver o que sai.</AppText>
        ) : (
          <>
            <AppText variant="caption">O time monta um personagem só e os membros revezam quem escolhe o atributo.</AppText>
            {teams.map((team, index) => (
              <AppText key={team.join('|')}>{`${mode.group} ${index + 1}: ${teamName(team)}`}</AppText>
            ))}
            <AppButton
              label="Sortear outros times"
              icon="shuffle-outline"
              variant="secondary"
              onPress={() => setDrawn({ size: activeSize, teams: randomPairs(players, Math.random, activeSize) })}
            />
          </>
        )}
        {players.length < 4 ? <AppText variant="caption">{`Dupla precisa de 2 jogadores, Trio de 3 e Quarteto de 4.`}</AppText> : null}
      </Card>

      <Card style={styles.section}>
        <AppText variant="subtitle">Girar de novo</AppText>
        <AppText variant="caption">Quantas vezes cada um pode descartar o personagem sorteado e girar outra vez.</AppText>
        <View style={styles.chips}>
          {BUILD_REROLL_OPTIONS.map((option) => (
            <Chip key={option} label={option === 0 ? 'Nenhuma' : String(option)} selected={rerolls === option} onPress={() => setRerolls(option)} />
          ))}
        </View>
      </Card>

      <AppButton
        label="Começar"
        icon="play-outline"
        disabled={players.length === 0}
        onPress={() => {
          void playSoundEffect('start');
          onStart({ universe, rerolls, teams }, teams.map(teamName));
        }}
      />
    </GameScreen>
  );
}

function initials(name: string) {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Character picture from the internet; initials when there is none or it fails to load. */
function Portrait({ character, size }: { character?: BuildCharacter; size: number }) {
  const { colors } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const uri = character && SHOW_CHARACTER_IMAGES ? buildCharacterImages[character.id] : undefined;
  useEffect(() => setFailed(false), [uri]);
  const frame = { width: size, height: size, borderRadius: size * 0.22, borderColor: colors.border, backgroundColor: colors.surfaceStrong };
  if (!character) return <View style={[styles.portrait, frame]} />;
  if (!uri || failed) {
    return (
      <View style={[styles.portrait, frame, { backgroundColor: colors.accentSoft }]}>
        <AppText variant={size >= 80 ? 'display' : 'subtitle'} tone="accent">
          {initials(character.name)}
        </AppText>
      </View>
    );
  }
  return <Image source={{ uri }} onError={() => setFailed(true)} style={[styles.portrait, frame]} resizeMode="cover" accessibilityLabel={character.name} />;
}

/** Five pictures side by side with the attribute under each. */
function PortraitStrip({ slots }: { slots: BuildSlots | undefined }) {
  return (
    <View style={styles.strip}>
      {buildStats.map((stat) => (
        <View key={stat.id} style={styles.stripItem}>
          <Portrait character={slots?.[stat.id]} size={56} />
          <AppText variant="caption" align="center">
            {stat.name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** The team's character so far. With `scores`, shows each rating as a bar (reveal). */
function BuildCard({ slots, title, scores }: { slots: BuildSlots | undefined; title: string; scores?: boolean }) {
  const { colors } = useAppTheme();
  if (scores) {
    const rows = buildStats.map((stat) => {
      const character = slots?.[stat.id];
      return { id: stat.id, label: `${stat.name}: ${character?.name ?? '-'}`, value: character?.stats[stat.id] ?? 0, note: character?.origin };
    });
    return (
      <Card style={styles.section}>
        <AppText variant="subtitle">{title}</AppText>
        <ResultBars rows={rows} unit="ponto" unitPlural="pontos" />
      </Card>
    );
  }
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{title}</AppText>
      {buildStats.map((stat) => {
        const character = slots?.[stat.id];
        return (
          <View key={stat.id} style={styles.slotRow}>
            {character ? <Portrait character={character} size={32} /> : <Ionicons name={stat.icon} size={18} color={colors.borderStrong} style={styles.slotIcon} />}
            <AppText variant="caption" style={styles.slotLabel}>
              {stat.name}
            </AppText>
            <AppText tone={character ? 'default' : 'muted'} style={styles.flex}>
              {character ? character.name : 'vazio'}
            </AppText>
          </View>
        );
      })}
    </Card>
  );
}

function SpinStep({ state, onSpin }: { state: BuildState; onSpin: () => void }) {
  const team = currentTeam(state);
  const { colors } = useAppTheme();
  return (
    <>
      <Card style={styles.spinCard}>
        <Ionicons name="sync-circle-outline" size={56} color={colors.accentText} />
        <AppText variant="title" align="center">
          Gire a roleta
        </AppText>
        <AppText align="center">Saiu um personagem? Escolha em qual atributo ele entra. Depois não dá para trocar.</AppText>
      </Card>
      <AppButton
        label="Girar a roleta"
        icon="sync-outline"
        onPress={() => {
          void hapticTap();
          void playSoundEffect('start');
          onSpin();
        }}
      />
      <BuildCard slots={state.builds[team]} title={`Personagem de ${team}`} />
    </>
  );
}

/** Cycles through names for a moment, then lands on the drawn character. */
function useRoulette(state: BuildState) {
  const [rolling, setRolling] = useState(true);
  const [name, setName] = useState('');
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const key = state.deckIndex;

  useEffect(() => {
    setRolling(true);
    const uri = state.current && SHOW_CHARACTER_IMAGES ? buildCharacterImages[state.current.id] : undefined;
    if (uri) Image.prefetch(uri).catch(() => undefined);
    let ticks = 0;
    timer.current = setInterval(() => {
      ticks += 1;
      const pick = state.deck[Math.floor(Math.random() * state.deck.length)];
      setName(pick?.name ?? '');
      if (ticks >= 12) {
        if (timer.current) clearInterval(timer.current);
        setRolling(false);
        void hapticSuccess();
        void playSoundEffect('reveal');
      }
    }, 90);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { rolling, name };
}

function PlaceStep({ state, onPlace, onReroll }: { state: BuildState; onPlace: (stat: (typeof buildStats)[number]['id']) => void; onReroll: () => void }) {
  const team = currentTeam(state);
  const slots = state.builds[team] ?? {};
  const roulette = useRoulette(state);
  const character = state.current;
  const rerollsLeft = state.rerollsLeft[team] ?? 0;

  return (
    <>
      <HighlightCard label={roulette.rolling ? 'Girando...' : 'Saiu'} value={roulette.rolling ? roulette.name : character?.name ?? ''} tone="accent">
        {!roulette.rolling && character ? (
          <View style={styles.center}>
            <Portrait character={character} size={140} />
          </View>
        ) : null}
        {!roulette.rolling && character ? (
          <AppText variant="caption" align="center">
            {character.origin}
          </AppText>
        ) : null}
      </HighlightCard>

      <Card style={styles.section}>
        <AppText variant="subtitle">Em qual atributo ele entra?</AppText>
        {buildStats.map((stat) => {
          const filled = slots[stat.id];
          return (
            <OptionButton
              key={stat.id}
              label={stat.name}
              description={filled ? `Já tem: ${filled.name}` : 'Livre'}
              icon={stat.icon}
              disabled={Boolean(filled) || roulette.rolling}
              onPress={() => onPlace(stat.id)}
            />
          );
        })}
      </Card>

      {rerollsLeft > 0 ? (
        <AppButton
          label={`Girar de novo (${rerollsLeft} ${rerollsLeft === 1 ? 'restante' : 'restantes'})`}
          icon="refresh-outline"
          variant="secondary"
          disabled={roulette.rolling}
          onPress={() => {
            void playSoundEffect('start');
            onReroll();
          }}
        />
      ) : null}
    </>
  );
}

function RevealStep({ state, onNext }: { state: BuildState; onNext: () => void }) {
  const team = revealedTeam(state);
  const rows = finalRanking(state);
  const position = rows.find((row) => row.playerId === team)?.position ?? 0;
  const isLast = state.revealIndex + 1 >= state.revealOrder.length;
  const slots = team ? state.builds[team] : undefined;
  const perfect = isPerfectBuild(slots);
  // Reveal index whose 50/50 celebration was already closed on this phone.
  const [celebrated, setCelebrated] = useState(-1);

  useEffect(() => {
    // The 50/50 celebration has its own sounds.
    if (perfect) return;
    void hapticSuccess();
    void playSoundEffect('reveal');
  }, [perfect, state.revealIndex]);

  if (!team) return null;
  return (
    <>
      <AppText variant="eyebrow" align="center">
        {state.players.length > 1 ? `Revelando do último para o primeiro` : 'Seu personagem'}
      </AppText>
      <HighlightCard label={state.players.length > 1 ? `${position}º lugar` : 'Total'} value={team} tone="accent">
        <AppText variant="title" align="center">{`${buildTotal(slots)} de ${BUILD_MAX_TOTAL} pontos`}</AppText>
        {perfect ? (
          <AppText variant="subtitle" tone="accent" align="center">
            Personagem perfeito!
          </AppText>
        ) : null}
      </HighlightCard>
      {perfect && celebrated !== state.revealIndex ? (
        <PerfectCelebration
          key={state.revealIndex}
          title="Personagem perfeito!"
          name={team}
          items={buildStats.map((stat) => ({ id: stat.id, label: stat.name, points: slots?.[stat.id]?.stats[stat.id] ?? 0, picture: <Portrait character={slots?.[stat.id]} size={60} /> }))}
          onClose={() => setCelebrated(state.revealIndex)}
        />
      ) : null}
      <PortraitStrip slots={state.builds[team]} />
      <BuildCard slots={state.builds[team]} title="Notas de cada atributo" scores />
      <AppButton label={isLast ? 'Ver resultado final' : 'Próximo personagem'} icon="arrow-forward-outline" onPress={onNext} />
      {perfect ? <AppButton label="Ver a animação de novo" icon="sparkles-outline" variant="secondary" onPress={() => setCelebrated(-1)} /> : null}
    </>
  );
}

function FinalStep({ state, onPlayAgain, onChangeSettings }: { state: BuildState; onPlayAgain: () => void; onChangeSettings: () => void }) {
  const rows = finalRanking(state);
  const champion = rows[0]?.playerId;
  const solo = state.players.length === 1;
  return (
    <FinalPanel rows={solo ? undefined : rows} onPlayAgain={onPlayAgain} onChangeSettings={onChangeSettings} subtitle={solo ? undefined : 'Quem montou o personagem mais forte:'}>
      {champion ? <PortraitStrip slots={state.builds[champion]} /> : null}
      {champion ? <BuildCard slots={state.builds[champion]} title={solo ? `Seu personagem: ${buildTotal(state.builds[champion])} pontos` : `Personagem campeão: ${champion}`} /> : null}
    </FinalPanel>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  spinCard: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.lg },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  slotLabel: { width: 96 },
  slotIcon: { width: 32, textAlign: 'center' },
  portrait: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  strip: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  stripItem: { alignItems: 'center', gap: 4, flex: 1 },
  center: { alignItems: 'center', paddingVertical: spacing.xs },
  flex: { flex: 1 }
});
