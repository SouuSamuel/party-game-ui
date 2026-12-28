import { bestHighlight } from '../games/engine/matchHighlights';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { FinalPanel, ResultBars, RoundBadge } from '../components/game';
import { BuildShowdown } from '../components/BuildShowdown';
import { CharacterPortrait } from '../components/CharacterPortrait';
import { PerfectCelebration } from '../components/PerfectCelebration';
import { buildStats, buildUniverses, type BuildCharacter, type BuildStatId, type BuildUniverse } from '../games/build-hero/content';
import { buildCharacterImages, SHOW_CHARACTER_IMAGES } from '../games/build-hero/images';
import {
  BUILD_MAX_TOTAL,
  BUILD_REROLL_OPTIONS,
  BUILD_SLOT_COUNT,
  buildDuels,
  buildHeroModule,
  buildTotal,
  currentChooser,
  currentRound,
  currentTeam,
  emptySlots,
  finalRanking,
  isBuildComplete,
  isPerfectBuild,
  revealedTeam,
  teamChooser,
  teamOf,
  type BuildConfig,
  type BuildSlots,
  type BuildState,
  type BuildTeamMove,
  type BuildTeamSize
} from '../games/build-hero/state';
import { groupUp, randomPairs, teamName } from '../games/engine/teams';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { useOnlineMatch } from '../online/match/OnlineMatchContext';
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
  const match = useLocalMatch(buildHeroModule, players, 'monte-personagem');
  const { state } = match;

  if (!state) return <ConfigStep players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow={universeName(state.config.universe)} title={NAME} art={getGameArt('monte-personagem')} onBack={() => router.back()} />;

  if (state.phase === 'together') {
    return (
      <GameScreen>
        {header}
        <TogetherStep state={state} onMove={(team, step, move) => match.dispatch({ type: 'TEAM', team, step, move })} />
      </GameScreen>
    );
  }

  if (state.phase === 'final' && state.config.together) {
    return (
      <GameScreen>
        {header}
        <TogetherFinal state={state} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />
      </GameScreen>
    );
  }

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
  const lastTurn = state.turn + 1 === state.players.length * BUILD_SLOT_COUNT;
  const next = state.players[(state.turn + 1) % state.players.length];
  const instruction = !solo ? "Você joga por " + team
    : state.phase === "place" ? "Escolha uma vaga livre. Só esse atributo entra no seu personagem."
    : lastTurn ? "Último giro! Escolha o atributo para ver o resultado."
    : state.players.length > 1 ? "Gire, escolha um atributo e passe o celular para " + next + "."
    : "Gire e escolha uma vaga livre.";
  return (
    <GameScreen>
      {header}
      <RoundBadge round={currentRound(state) + 1} total={BUILD_SLOT_COUNT} label={`Vez de ${team}`} />
      <HighlightCard label={state.phase === 'spin' ? (state.players.length > 1 ? "Celular com" : "Vez de") : "Escolhe agora"} value={currentChooser(state)} />
      <AppText align="center">{instruction}</AppText>
      {state.phase === 'spin' ? (
        <SpinStep slots={state.builds[team]} team={team} onSpin={() => match.dispatch({ type: 'SPIN' })} />
      ) : (
        <PlaceStep key={team + ":" + state.deckIndex}
          slots={state.builds[team]}
          character={state.current}
          rollKey={state.deckIndex}
          rerollsLeft={state.rerollsLeft[team] ?? 0}
          onPlace={(stat) => match.dispatch({ type: 'PLACE', stat })}
          onReroll={() => match.dispatch({ type: 'REROLL' })}
        />
      )}
    </GameScreen>
  );
}

function ConfigStep({ players, onStart }: { players: string[]; onStart: (config: BuildConfig, units: readonly string[]) => void }) {
  const online = useOnlineMatch();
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
            icon={item.id === 'animais' ? 'paw-outline' : item.id === 'mitologia' ? 'shield-outline' : item.id === 'animes' ? 'flame-outline' : 'flash-outline'}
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

      {!online && players.length > 1 ? <AppText align="center">Cada lado monta seu próprio personagem. Alternem o celular após cada escolha. No fim, vence a maior soma dos cinco atributos.</AppText> : null}
      {online ? <AppText align="center">Cada um gira e escolhe no próprio celular, todos ao mesmo tempo. No fim tem o confronto.</AppText> : null}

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
        label="Começar partida"
        icon="play-outline"
        disabled={players.length === 0}
        onPress={() => {
          void playSoundEffect('start');
          onStart({ universe, rerolls, teams, together: Boolean(online) }, teams.map(teamName));
        }}
      />
    </GameScreen>
  );
}

/** Five pictures side by side with the attribute under each. */
function PortraitStrip({ slots }: { slots: BuildSlots | undefined }) {
  return (
    <View style={styles.strip}>
      {buildStats.map((stat) => (
        <View key={stat.id} style={styles.stripItem}>
          <CharacterPortrait character={slots?.[stat.id]} size={56} />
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
            {character ? <CharacterPortrait character={character} size={32} /> : <Ionicons name={stat.icon} size={18} color={colors.borderStrong} style={styles.slotIcon} />}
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

function SpinStep({ slots, team, busy, onSpin }: { slots: BuildSlots | undefined; team: string; busy?: boolean; onSpin: () => void }) {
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
        label={busy ? 'Girando...' : 'Girar a roleta'}
        icon="sync-outline"
        disabled={busy}
        onPress={() => {
          void hapticTap();
          void playSoundEffect('start');
          onSpin();
        }}
      />
      <BuildCard slots={slots} title={`Personagem de ${team}`} />
    </>
  );
}

/** Cycles through names for a moment, then lands on the drawn character. */
function useRoulette(character: BuildCharacter | undefined, key: number) {
  const [rolling, setRolling] = useState(true);
  const [name, setName] = useState('');
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    setRolling(true);
    const uri = character && SHOW_CHARACTER_IMAGES ? buildCharacterImages[character.id] : undefined;
    if (uri) Image.prefetch(uri).catch(() => undefined);
    let ticks = 0;
    timer.current = setInterval(() => {
      ticks += 1;
      setName(buildStats[ticks % buildStats.length].name + '…');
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
  }, [key, character?.id]);

  return { rolling, name };
}

type PlaceStepProps = {
  slots: BuildSlots | undefined;
  character?: BuildCharacter;

  /** Changes on every draw: the roulette spins again. */
  rollKey: number;
  rerollsLeft: number;
  busy?: boolean;
  /** Set when a team mate is the one choosing: the screen only shows what is going on. */
  chooser?: string;
  onPlace: (stat: BuildStatId) => void;
  onReroll: () => void;
};

function PlaceStep({ slots = {}, character, rollKey, rerollsLeft, busy, chooser, onPlace, onReroll }: PlaceStepProps) {
  const roulette = useRoulette(character, rollKey);
  const locked = roulette.rolling || Boolean(busy) || Boolean(chooser);

  return (
    <>
      <HighlightCard label={roulette.rolling ? "Girando..." : "Saiu"} value={roulette.rolling ? roulette.name || "…" : character?.name ?? ""} tone="accent">
        {!roulette.rolling && character ? (
          <View style={styles.center}>
            <CharacterPortrait character={character} size={140} />
          </View>
        ) : null}
        {!roulette.rolling && character ? (
          <AppText variant="caption" align="center">
            {character.origin}
          </AppText>
        ) : null}
      </HighlightCard>

      <Card style={styles.section}>
        <AppText variant="subtitle">{chooser ? `${chooser} está escolhendo o atributo` : 'Em qual atributo ele entra?'}</AppText>
        {buildStats.map((stat) => {
          const filled = slots[stat.id];
          return (
            <OptionButton
              key={stat.id}
              label={stat.name}
              description={filled ? `Já tem: ${filled.name}` : 'Livre'}
              icon={stat.icon}
              disabled={Boolean(filled) || locked}
              onPress={() => onPlace(stat.id)}
            />
          );
        })}
      </Card>

      {rerollsLeft > 0 && !chooser ? (
        <AppButton
          label={`Girar de novo (${rerollsLeft} ${rerollsLeft === 1 ? 'restante' : 'restantes'})`}
          icon="refresh-outline"
          variant="secondary"
          disabled={locked}
          onPress={() => {
            void playSoundEffect('start');
            onReroll();
          }}
        />
      ) : null}
    </>
  );
}

/** Online: every team plays at its own pace; whoever finishes waits here for the others. */
function TogetherStep({ state, onMove }: { state: BuildState; onMove: (team: string, step: number, move: BuildTeamMove) => void }) {
  const online = useOnlineMatch();
  const me = online?.myName ?? '';
  const team = teamOf(state, me);
  const step = team ? state.steps[team] ?? 0 : 0;
  // Step of a move that is on its way to the room: locks the buttons until it comes back.
  const [sent, setSent] = useState<number>();
  const busy = sent === step;

  useEffect(() => {
    if (sent === undefined) return undefined;
    // Lost connection: let the player try again.
    const timer = setTimeout(() => setSent(undefined), 6000);
    return () => clearTimeout(timer);
  }, [sent]);

  const progress = <TeamProgress state={state} mine={team} isAway={online?.isAway} onAutofill={(other) => onMove(other, state.steps[other] ?? 0, { type: 'AUTOFILL' })} />;
  if (!team || isBuildComplete(state.builds[team])) {
    return (
      <>
        <Card style={styles.spinCard}>
          <AppText variant="title" align="center">
            {team ? 'Seu personagem está pronto!' : 'Partida em andamento'}
          </AppText>
          <AppText align="center">O confronto começa quando todo mundo terminar.</AppText>
        </Card>
        {progress}
        {team ? <BuildCard slots={state.builds[team]} title={`Personagem de ${team}`} /> : null}
      </>
    );
  }

  const move = (next: BuildTeamMove) => {
    setSent(step);
    onMove(team, step, next);
  };
  const chooser = teamChooser(state, team);
  const myTurn = chooser === me || Boolean(online?.isAway(chooser));
  const hand = state.hands[team];
  const round = BUILD_SLOT_COUNT - emptySlots(state.builds[team]).length + 1;
  return (
    <>
      <RoundBadge round={round} total={BUILD_SLOT_COUNT} label={team === me ? 'Todos ao mesmo tempo' : `Time ${team}`} />
      {team !== me ? <AppText align="center">{myTurn ? 'Agora é você quem escolhe' : `Quem escolhe agora: ${chooser}`}</AppText> : null}
      {hand ? (
        <PlaceStep key={team + ":" + step}
          slots={state.builds[team]}
          character={hand}
          rollKey={step}
          rerollsLeft={state.rerollsLeft[team] ?? 0}
          busy={busy}
          chooser={myTurn ? undefined : chooser}
          onPlace={(stat) => move({ type: 'PLACE', stat })}
          onReroll={() => move({ type: 'REROLL' })}
        />
      ) : myTurn ? (
        <SpinStep slots={state.builds[team]} team={team} busy={busy} onSpin={() => move({ type: 'SPIN' })} />
      ) : (
        <BuildCard slots={state.builds[team]} title={`Personagem de ${team}`} />
      )}
      {progress}
    </>
  );
}

/** How far each rival is (never what they picked: that is for the confrontation). */
function TeamProgress({ state, mine, isAway, onAutofill }: { state: BuildState; mine?: string; isAway?: (player: string) => boolean; onAutofill: (team: string) => void }) {
  const { colors } = useAppTheme();
  const rivals = state.players.filter((team) => team !== mine);
  if (rivals.length === 0) return null;
  const waiting = !mine || isBuildComplete(state.builds[mine]);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">Como estão os outros</AppText>
      {rivals.map((team) => {
        const filled = BUILD_SLOT_COUNT - emptySlots(state.builds[team]).length;
        const done = filled === BUILD_SLOT_COUNT;
        const away = !done && (state.config.teams[state.players.indexOf(team)] ?? []).every((member) => isAway?.(member));
        return (
          <View key={team} style={styles.section}>
            <View style={styles.slotRow}>
              <AppText tone="default" style={styles.flex}>
                {team}
              </AppText>
              {away ? <AppText variant="caption">saiu</AppText> : null}
              <View style={styles.dots} accessible accessibilityLabel={`${filled} de ${BUILD_SLOT_COUNT}`}>
                {buildStats.map((stat, index) => (
                  <View key={stat.id} style={[styles.dot, { backgroundColor: index < filled ? colors.accent : colors.surfaceStrong }]} />
                ))}
              </View>
              <Ionicons name={done ? 'checkmark-circle' : 'hourglass-outline'} size={20} color={done ? colors.accentText : colors.mutedStrong} />
            </View>
            {away && waiting ? <AppButton label={`Completar por ${team}`} icon="shuffle-outline" variant="secondary" onPress={() => onAutofill(team)} /> : null}
          </View>
        );
      })}
    </Card>
  );
}

/** Online end: the confrontation plays on each phone, then any 50/50, then who beat whom. */
function TogetherFinal({ state, onPlayAgain, onChangeSettings }: { state: BuildState; onPlayAgain: () => void; onChangeSettings: () => void }) {
  const online = useOnlineMatch();
  const [fought, setFought] = useState(state.players.length < 2);
  const [celebrated, setCelebrated] = useState(0);
  const perfect = state.players.filter((team) => isPerfectBuild(state.builds[team]));
  const star = perfect[celebrated];

  if (!fought) return <BuildShowdown teams={state.players.map((name) => ({ name, slots: state.builds[name] ?? {} }))} onDone={() => setFought(true)} />;
  if (star) return <Celebration key={star} team={star} slots={state.builds[star]} onClose={() => setCelebrated(celebrated + 1)} />;
  if (state.players.length < 2) return <FinalStep state={state} onPlayAgain={onPlayAgain} onChangeSettings={onChangeSettings} />;

  const rows = finalRanking(state);
  const winners = rows.filter((row) => row.position === 1).map((row) => row.playerId);
  const few = state.players.length <= 4;
  const focus = teamOf(state, online?.myName ?? '') ?? winners[0];
  return (
    <FinalPanel
      rows={rows}
      onPlayAgain={onPlayAgain}
      onChangeSettings={onChangeSettings}
      subtitle={winners.length > 1 ? `Empate entre ${winners.join(' e ')}!` : `${winners[0]} montou o personagem mais forte!`}
    >
      <DuelsCard title={few ? 'Quem ganhou de quem' : `Confrontos de ${focus}`} duels={few ? buildDuels(state) : buildDuels(state, focus)} />
      {few ? <StatsCard state={state} teams={rows.map((row) => row.playerId)} /> : <BuildCard slots={state.builds[focus]} title={`Personagem de ${focus}`} scores />}
    </FinalPanel>
  );
}

function DuelsCard({ title, duels }: { title: string; duels: ReturnType<typeof buildDuels> }) {
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{title}</AppText>
      {duels.map((duel) => (
        <View key={`${duel.a}|${duel.b}`} style={styles.duel}>
          <View style={styles.slotRow}>
            <AppText variant="subtitle" align="right" tone={duel.winner === duel.a ? 'accent' : 'muted'} style={styles.flex}>
              {duel.a}
            </AppText>
            <AppText variant="title">{`${duel.pointsA} × ${duel.pointsB}`}</AppText>
            <AppText variant="subtitle" tone={duel.winner === duel.b ? 'accent' : 'muted'} style={styles.flex}>
              {duel.b}
            </AppText>
          </View>
          <AppText variant="caption" align="center">
            {`${duel.winner ? `${duel.winner} ganhou` : 'Empate'} · atributos: ${duel.statsA} a ${duel.statsB}`}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

/** Every attribute with each team's character, the best rating highlighted. */
function StatsCard({ state, teams }: { state: BuildState; teams: readonly string[] }) {
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">Atributo por atributo</AppText>
      {buildStats.map((stat) => {
        const rate = (team: string) => state.builds[team]?.[stat.id]?.stats[stat.id] ?? 0;
        const best = Math.max(...teams.map(rate));
        return (
          <View key={stat.id} style={styles.duel}>
            <AppText variant="eyebrow">{stat.name}</AppText>
            {teams.map((team) => {
              const character = state.builds[team]?.[stat.id];
              return (
                <View key={team} style={styles.slotRow}>
                  <CharacterPortrait character={character} size={36} />
                  <View style={styles.flex}>
                    <AppText tone="default">{character?.name ?? '-'}</AppText>
                    <AppText variant="caption">{team}</AppText>
                  </View>
                  <AppText variant="subtitle" tone={rate(team) === best ? 'accent' : 'muted'}>
                    {String(rate(team))}
                  </AppText>
                </View>
              );
            })}
          </View>
        );
      })}
    </Card>
  );
}

function Celebration({ team, slots, onClose }: { team: string; slots: BuildSlots | undefined; onClose: () => void }) {
  return (
    <PerfectCelebration
      title="Personagem perfeito!"
      name={team}
      items={buildStats.map((stat) => ({ id: stat.id, label: stat.name, points: slots?.[stat.id]?.stats[stat.id] ?? 0, picture: <CharacterPortrait character={slots?.[stat.id]} size={60} /> }))}
      onClose={onClose}
    />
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
        <Celebration key={state.revealIndex} team={team} slots={slots} onClose={() => setCelebrated(state.revealIndex)} />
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
  const champion = rows.filter(row => row.position === 1).length === 1 ? rows[0]?.playerId : undefined;
  const solo = state.players.length === 1;
  return (
    <FinalPanel rows={solo ? undefined : rows} highlights={bestHighlight('Atributo mais forte', state.players.flatMap(player => buildStats.flatMap(stat => { const value = state.builds[player]?.[stat.id]?.stats[stat.id]; return value === undefined ? [] : [{ playerId: player + ' (' + stat.name + ')', value }]; })), 'de 10')} onPlayAgain={onPlayAgain} onChangeSettings={onChangeSettings} subtitle={solo ? undefined : 'Quem montou o personagem mais forte:'}>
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
  duel: { gap: 4 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  strip: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  stripItem: { alignItems: 'center', gap: 4, flex: 1 },
  center: { alignItems: 'center', paddingVertical: spacing.xs },
  flex: { flex: 1 }
});
