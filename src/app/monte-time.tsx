import { bestHighlight } from '../games/engine/matchHighlights';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppHeader, AppText, Card, Chip, GameScreen, HighlightCard, OptionButton } from '../components/ui';
import { ChoiceChips, FinalPanel, RoundBadge } from '../components/game';
import { Confetti } from '../components/motion';
import {
  COACH_FORMATION_BONUS,
  formationById,
  formations,
  formationSlots,
  positionNames,
  type FootballPlayer,
  type FormationId
} from '../games/build-team/content';
import { footballImages, PLAYER_IMAGES_CREDIT, PLAYER_IMAGES_HEADERS, SHOW_PLAYER_IMAGES } from '../games/build-team/images';
import {
  buildTeamModule, teamModes, teamPools, balance, cost, BUDGET, type TeamAction,
  currentRound,
  currentTeam,
  emptySlots,
  finalRanking,
  leagueTable,
  roundMatches,
  slotRating,
  teamRatings,
  TEAM_REROLL_OPTIONS,
  TEAM_SLOT_COUNT,
  type MatchResult,
  type TableRow,
  type TeamBuild,
  type TeamConfig,
  type TeamState
} from '../games/build-team/state';
import {
  cupMatchOf,
  cupVerdict,
  CUP_GROUP_NAMES,
  CUP_GROUP_ROUNDS,
  CUP_STAGES,
  groupTable,
  lastStageOf,
  stageMatches,
  type Cup
} from '../games/build-team/cup';
import { useGamePlayers } from '../hooks/useGamePlayers';
import { useLocalMatch } from '../hooks/useLocalMatch';
import { spacing, useAppTheme } from '../styles/theme';
import { playSoundEffect } from '../utils/audio';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { getGameArt } from '../games/art';

const NAME = 'Monte seu Time';

export default function BuildTeamScreen() {
  const players = useGamePlayers();
  const match = useLocalMatch(buildTeamModule, players, 'monte-time');
  const { state } = match;

  if (!state) return <ConfigStep players={players} onStart={match.start} />;

  const header = <AppHeader eyebrow={state.players.length === 1 ? 'Solo' : `${state.players.length} times`} title={NAME} art={getGameArt('monte-time')} onBack={() => router.back()} />;
  const dispatch = match.dispatch;

  let body;
  if (state.phase === 'coach') body = <CoachStep state={state} onSpin={() => dispatch({ type: 'SPIN_COACH' })} />;
  else if (state.phase === 'formation') body = <FormationStep state={state} onPick={(formation) => dispatch({ type: 'FORMATION', formation })} />;
  else if (state.phase === 'spin') body = <SpinStep state={state} onSpin={() => dispatch({ type: 'SPIN' })} />;
  else if (state.phase === 'place')
    body = <PlaceStep state={state} onPlace={(slot) => dispatch({ type: 'PLACE', slot })} onReroll={() => dispatch({ type: 'REROLL' })} />;
  else if (state.phase === 'lineups') body = <>{state.config.variant === "Trocas" && !state.tradeDone ? <Trade state={state} send={dispatch} /> : null}{!state.offer ? <LineupsStep state={state} onNext={() => dispatch({ type: 'NEXT' })} onCup={() => dispatch({ type: 'START_CUP' })} /> : null}</>;
  else if (state.phase === 'match') body = <MatchStep state={state} onNext={() => dispatch({ type: 'NEXT' })} />;
  else if (state.phase === 'cup' && state.cup) body = <CupStep cup={state.cup} team={state.players[0]} onNext={() => dispatch({ type: 'NEXT' })} />;
  else if (state.phase === 'cup-match' && state.cup) body = <CupMatchStep cup={state.cup} team={state.players[0]} onNext={() => dispatch({ type: 'NEXT' })} />;
  else if (state.cup)
    body = (
      <CupFinalStep
        cup={state.cup}
        team={state.players[0]}
        onNewCup={() => dispatch({ type: 'START_CUP' })}
        onPlayAgain={match.playAgain}
        onChangeSettings={match.reset}
      />
    );
  else body = <FinalStep state={state} onPlayAgain={match.playAgain} onChangeSettings={match.reset} />;

  return (
    <GameScreen>
      {header}
      {body}
    </GameScreen>
  );
}

function ConfigStep({ players, onStart }: { players: string[]; onStart: (config: TeamConfig, units: readonly string[]) => void }) {
  const [variant, setVariant] = useState("Clássico");
  const [pool, setPool] = useState("Todos");
  const [rerolls, setRerolls] = useState<number>(2);
  const [hideOveralls, setHideOveralls] = useState(false);
  return (
    <GameScreen>
      <AppHeader eyebrow="Configurar partida" title={NAME} art={getGameArt('monte-time')} onBack={() => router.back()} />
      <ChoiceChips label="Formato" options={players.length > 1 ? teamModes : ["Clássico", "Orçamento"]} value={variant} onChange={setVariant} />
      {variant !== "Orçamento" ? <ChoiceChips label="Elenco • seleções e épocas" options={teamPools} value={pool} onChange={setPool} /> : null}
      {variant === "Orçamento" ? <AppText>{BUDGET} créditos para 11 contratações. Cada atleta custa de 1 a 3. A roleta reserva 1 por vaga e só oferece quem cabe no saldo.</AppText> : null}
      {variant === "Mesmo sorteio" ? <AppText>Os mesmos 11 atletas para todos, na mesma ordem e sem pulos. A escalação decide!</AppText> : null}
      {variant === "Trocas" ? <AppText>Antes da partida, o primeiro técnico pode negociar uma troca com outro time. Os dois precisam aceitar.</AppText> : null}
      {variant === "Voto coletivo" ? <AppText>Um time para a Copa. O primeiro técnico gira e cada um vota em uma vaga. Vence a mais votada. Em empate, vale o primeiro voto entre as empatadas. Sem pulos.</AppText> : null}
      <Card style={styles.section}>
        <AppText variant="subtitle">{variant === "Voto coletivo" ? "Uma seleção da galera" : players.length === 1 ? 'Modo solo' : `${players.length} técnicos na disputa`}</AppText>
        <AppText>
          {variant === 'Voto coletivo' || players.length === 1
            ? 'Sorteie o técnico, escolha a formação e monte o seu time na roleta. No fim você vê a nota geral do time e pode disputar uma copa contra a IA.'
            : players.length === 2
              ? 'Cada um monta o seu time na roleta e depois os dois se enfrentam numa partida. Empatou, vai para os pênaltis.'
              : 'Cada um monta o seu time na roleta e depois todos se enfrentam num campeonato de pontos corridos.'}
        </AppText>
        <AppText variant="caption">Jogador fora de posição perde nota. As seleções e décadas são recortes do elenco, com notas do jogo.</AppText>
        <AppText variant="caption">As notas são a opinião do app, para gerar discussão. Jogo de fã, sem ligação com jogadores, clubes ou ligas.</AppText>
        {SHOW_PLAYER_IMAGES ? <AppText variant="caption">{PLAYER_IMAGES_CREDIT}</AppText> : null}
      </Card>

      {variant !== 'Voto coletivo' && variant !== 'Mesmo sorteio' ? <Card style={styles.section}>
        <AppText variant="subtitle">Pular sorteio</AppText>
        <AppText variant="caption">Quantas vezes cada um pode descartar o jogador sorteado e girar de novo.</AppText>
        <View style={styles.chips}>
          {TEAM_REROLL_OPTIONS.map((option) => (
            <Chip key={option} label={option === 0 ? 'Nenhuma' : String(option)} selected={rerolls === option} onPress={() => setRerolls(option)} />
          ))}
        </View>
      </Card> : null}

      <Card style={styles.section}>
        <AppText variant="subtitle">Nota geral dos jogadores</AppText>
        <AppText variant="caption">No modo mistério, ninguém vê a nota geral de quem sai na roleta. Só a posição. As notas aparecem no fim.</AppText>
        <View style={styles.chips}>
          <Chip label="Mostrar" icon="eye-outline" selected={!hideOveralls} onPress={() => setHideOveralls(false)} />
          <Chip label="Esconder (mistério)" icon="eye-off-outline" selected={hideOveralls} onPress={() => setHideOveralls(true)} />
        </View>
      </Card>

      <AppButton
        label="Começar partida"
        icon="play-outline"
        disabled={players.length === 0}
        onPress={() => {
          void playSoundEffect('start');
          const collective = variant === 'Voto coletivo';
          onStart({ variant, pool: variant === 'Orçamento' ? 'Todos' : pool, voters: collective ? [...players] : undefined, rerolls, hideOveralls }, collective ? players.slice(0, 1) : players);
        }}
      />
    </GameScreen>
  );
}

// ---------- pictures ----------

function initials(name: string) {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Browsers send their own User-Agent and do not let a page change it. */
function photoSource(uri: string) {
  return Platform.OS === 'web' ? { uri } : { uri, headers: PLAYER_IMAGES_HEADERS };
}

/** Photo from the internet; initials when there is none or it fails to load. */
function Portrait({ id, name, size, label }: { id?: string; name?: string; size: number; label?: string }) {
  const { colors } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState(1.3);
  const uri = id && SHOW_PLAYER_IMAGES ? footballImages[id] : undefined;
  useEffect(() => setFailed(false), [uri]);
  const frame = { width: size, height: size, borderRadius: size / 2, borderColor: colors.borderStrong, backgroundColor: colors.surfaceStrong };
  if (!name) {
    return (
      <View style={[styles.portrait, frame, { borderStyle: 'dashed' }]}>
        {label ? (
          <AppText variant="caption" tone="muted">
            {label}
          </AppText>
        ) : null}
      </View>
    );
  }
  if (!uri || failed) {
    return (
      <View style={[styles.portrait, frame, { backgroundColor: colors.accentSoft }]}>
        <AppText variant={size >= 80 ? 'display' : 'body'} tone="accent">
          {initials(name)}
        </AppText>
      </View>
    );
  }
  // Full height of the photo, aligned to the top: the crop loses the shirt or the legs, never the head.
  return (
    <View style={[styles.portrait, frame, styles.photoFrame]}>
      <Image
        source={photoSource(uri)}
        onError={() => setFailed(true)}
        onLoad={(event) => {
          const source = event.nativeEvent.source;
          if (source?.width && source?.height) setRatio(Math.max(1, source.height / source.width));
        }}
        style={{ width: size, height: size * ratio }}
        resizeMode="cover"
        accessibilityLabel={name}
      />
    </View>
  );
}

function shortName(name: string) {
  const parts = name.split(' ');
  if (parts.length < 2 || name.length <= 13) return name;
  const particle = parts[parts.length - 2];
  return /^(de|da|do|van|ter|di)$/i.test(particle) ? `${particle} ${parts[parts.length - 1]}` : parts[parts.length - 1];
}

// ---------- pitch ----------

/**
 * The team on the field, attack at the top. With `candidate`, empty slots are buttons that show
 * the rating the drawn player would have there.
 */
function Pitch({ build, candidate, onPick, disabled, hidden }: { build: TeamBuild; candidate?: FootballPlayer; onPick?: (slot: number) => void; disabled?: boolean; hidden?: boolean }) {
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(320);
  if (!build.formation) return null;
  const formation = formationById(build.formation);
  const widest = Math.max(...formation.rows.map((row) => row.length));
  // Slot width shrinks on rows of 5 so narrow phones still fit the whole line.
  const slotWidth = Math.min(66, Math.floor((width - 8) / widest) - 6);
  const photo = Math.min(42, slotWidth - 12);
  let index = 0;
  const rows = formation.rows.map((row) => row.map((position) => ({ position, slot: index++ })));
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.pitch, { borderColor: colors.borderStrong, backgroundColor: colors.successSoft }]}>
      <View style={[styles.pitchLine, { backgroundColor: colors.border }]} />
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.pitchRow}>
          {row.map(({ position, slot }) => {
            const player = build.lineup[slot];
            const open = !player && candidate && onPick && !disabled;
            const rating = player ? slotRating(player, position) : candidate ? slotRating(candidate, position) : undefined;
            const loss = player ? player.overall - (rating ?? 0) : candidate ? candidate.overall - (rating ?? 0) : 0;
            const content = (
              <View style={[styles.slot, { width: slotWidth }]}>
                {player ? <Portrait id={player.id} name={player.name} size={photo} /> : <Portrait size={photo} label={position} />}
                <AppText variant="caption" align="center" numberOfLines={1} style={[styles.slotName, { width: slotWidth }]}>
                  {player ? shortName(player.name) : ' '}
                </AppText>
                {rating !== undefined && (player || open) ? (
                  <View style={[styles.ratingBadge, { backgroundColor: open ? (loss > 0 ? colors.dangerSoft : colors.accent) : colors.surfaceStrong }]}>
                    <AppText variant="caption" style={{ fontSize: 11, lineHeight: 14, color: open && loss === 0 ? colors.onAccent : colors.text }}>
                      {hidden ? (loss > 0 ? `−${loss}` : player ? '?' : 'ok') : loss > 0 ? `${rating} (−${loss})` : String(rating)}
                    </AppText>
                  </View>
                ) : null}
              </View>
            );
            if (!open) return <View key={slot}>{content}</View>;
            return (
              <Pressable
                key={slot}
                accessibilityRole="button"
                accessibilityLabel={hidden ? `Colocar de ${positionNames[position]}${loss > 0 ? `, perde ${loss}` : ''}` : `Colocar de ${positionNames[position]}, nota ${rating}`}
                onPress={() => {
                  void hapticTap();
                  void playSoundEffect('select');
                  onPick(slot);
                }}
                style={({ pressed }) => [styles.slotButton, { borderColor: colors.accent, opacity: pressed ? 0.6 : 1 }]}
              >
                {content}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function RatingsRow({ build, hidden }: { build: TeamBuild; hidden?: boolean }) {
  const ratings = teamRatings(build);
  if (hidden) {
    return (
      <AppText variant="caption" align="center">
        Modo mistério: a nota geral do time aparece quando todos terminarem.
      </AppText>
    );
  }
  const items = [
    { label: 'Nota geral', value: ratings.overall },
    { label: 'Ataque', value: ratings.ataque },
    { label: 'Meio', value: ratings.meio },
    { label: 'Defesa', value: ratings.defesa }
  ];
  return (
    <View style={styles.ratings}>
      {items.map((item, index) => (
        <View key={item.label} style={styles.ratingItem}>
          <AppText variant={index === 0 ? 'title' : 'subtitle'} tone={index === 0 ? 'accent' : 'default'} align="center">
            {item.value || '-'}
          </AppText>
          <AppText variant="caption" align="center">
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function CoachLine({ build }: { build: TeamBuild }) {
  if (!build.coach) return null;
  const match = build.coach.formation === build.formation;
  return (
    <View style={styles.coachLine}>
      <Portrait id={build.coach.id} name={build.coach.name} size={32} />
      <AppText variant="caption" style={styles.flex}>
        {`Técnico: ${build.coach.name}${build.formation ? ` · ${build.formation}` : ''}${match ? ` (+${COACH_FORMATION_BONUS})` : ''}`}
      </AppText>
    </View>
  );
}

// ---------- roulette ----------

const rouletteNames = ['Pelé', 'Mbappé', 'Haaland', 'Vinícius Júnior', 'Zidane', 'Messi', 'Rodri', 'Alisson', 'Ronaldinho', 'Kane', 'Yamal', 'Cafu', 'Bellingham', 'Ronaldo', 'Salah'];

/** Cycles through names for a moment, then lands on the drawn one. */
function useRoulette(key: string | number, prefetch?: string) {
  const [rolling, setRolling] = useState(true);
  const [name, setName] = useState('');
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    setRolling(true);
    const uri = prefetch && SHOW_PLAYER_IMAGES ? footballImages[prefetch] : undefined;
    // Prefetch cannot send headers, so on Android Wikimedia would refuse it.
    if (uri && Platform.OS !== 'android') Image.prefetch(uri).catch(() => undefined);
    let ticks = 0;
    timer.current = setInterval(() => {
      ticks += 1;
      setName(rouletteNames[Math.floor(Math.random() * rouletteNames.length)]);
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

// ---------- steps ----------

function TurnTitle({ team, solo }: { team: string; solo: boolean }) {
  return solo ? null : (
    <AppText variant="eyebrow" align="center">
      {`Vez de ${team}`}
    </AppText>
  );
}

function CoachStep({ state, onSpin }: { state: TeamState; onSpin: () => void }) {
  const { colors } = useAppTheme();
  const team = currentTeam(state);
  return (
    <>
      <TurnTitle team={team} solo={state.players.length === 1} />
      <Card style={styles.spinCard}>
        <Ionicons name="clipboard-outline" size={52} color={colors.accentText} />
        <AppText variant="title" align="center">
          Sorteie o técnico
        </AppText>
        <AppText align="center">{`Cada técnico tem uma formação favorita. Jogando nela, o time ganha +${COACH_FORMATION_BONUS} de nota geral.`}</AppText>
      </Card>
      <AppButton
        label="Sortear técnico"
        icon="sync-outline"
        onPress={() => {
          void hapticTap();
          void playSoundEffect('start');
          onSpin();
        }}
      />
    </>
  );
}

const formationText: Record<FormationId, string> = {
  '4-3-3': '4 defensores, 3 no meio e 3 atacantes com pontas.',
  '4-4-2': 'Clássico: 4 atrás, 4 no meio e dupla de ataque.',
  '4-2-3-1': '2 volantes, um meia e 3 jogadores atrás de um centroavante.',
  '3-5-2': '3 zagueiros, alas abertos, meio forte e dois atacantes.',
  '5-3-2': 'Retranca: 5 atrás e contra-ataque com dois atacantes.'
};

function FormationStep({ state, onPick }: { state: TeamState; onPick: (formation: FormationId) => void }) {
  const team = currentTeam(state);
  const coach = state.teams[team]?.coach;
  const roulette = useRoulette(`coach:${state.setupIndex}`, coach?.id);
  return (
    <>
      <TurnTitle team={team} solo={state.players.length === 1} />
      <HighlightCard label={roulette.rolling ? 'Sorteando...' : 'Seu técnico'} value={roulette.rolling ? roulette.name : coach?.name ?? ''} tone="accent">
        {!roulette.rolling && coach ? (
          <View style={styles.center}>
            <Portrait id={coach.id} name={coach.name} size={110} />
            <AppText align="center">{`Formação favorita: ${coach.formation}`}</AppText>
          </View>
        ) : null}
      </HighlightCard>
      <Card style={styles.section}>
        <AppText variant="subtitle">Escolha a formação</AppText>
        {formations.map((formation) => (
          <OptionButton
            key={formation.id}
            label={coach?.formation === formation.id ? `${formation.id} (favorita, +${COACH_FORMATION_BONUS})` : formation.id}
            description={formationText[formation.id]}
            icon={coach?.formation === formation.id ? 'star' : 'grid-outline'}
            disabled={roulette.rolling}
            onPress={() => onPick(formation.id)}
          />
        ))}
      </Card>
    </>
  );
}

function SpinStep({ state, onSpin }: { state: TeamState; onSpin: () => void }) {
  const team = currentTeam(state);
  const build = state.teams[team];
  return (
    <>
      <RoundBadge round={currentRound(state) + 1} total={TEAM_SLOT_COUNT} label={state.players.length === 1 ? 'Montando o time' : `Vez de ${team}`} />
      <AppButton
        label="Girar a roleta"
        icon="sync-outline"
        onPress={() => {
          void hapticTap();
          void playSoundEffect('start');
          onSpin();
        }}
      />
      {build ? (
        <Card style={styles.section}>
          <CoachLine build={build} />
          <Pitch build={build} hidden={state.config.hideOveralls} />
          <RatingsRow build={build} hidden={state.config.hideOveralls} />
        </Card>
      ) : null}
    </>
  );
}

function PlaceStep({ state, onPlace, onReroll }: { state: TeamState; onPlace: (slot: number) => void; onReroll: () => void }) {
  const team = currentTeam(state);
  const build = state.teams[team];
  const player = state.current;
  const roulette = useRoulette(state.draws, player?.id);
  const rerollsLeft = state.rerollsLeft[team] ?? 0;
  if (!build || !player) return null;
  const slots = formationSlots(build.formation ?? '4-3-3');
  const fits = emptySlots(build).some((slot) => slots[slot] === player.position);

  return (
    <>
      <RoundBadge round={currentRound(state) + 1} total={TEAM_SLOT_COUNT} label={state.players.length === 1 ? 'Montando o time' : `Vez de ${team}`} />
      {state.config.voters ? <HighlightCard label="Quem vota na vaga" value={state.config.voters[state.ballots?.length ?? 0]} /> : null}
      {!roulette.rolling && state.config.variant === "Orçamento" ? <AppText align="center">Saldo {balance(build)} • Custa {cost(player)} • Sobram {balance(build) - cost(player)}</AppText> : null}
      <HighlightCard label={roulette.rolling ? 'Girando...' : player.legend ? 'Saiu uma lenda!' : 'Saiu'} value={roulette.rolling ? roulette.name : player.name} tone="accent">
        {!roulette.rolling ? (
          <View style={styles.center}>
            <Portrait id={player.id} name={player.name} size={120} />
            <View style={styles.chips}>
              <Chip label={state.config.hideOveralls ? 'Nota geral: ?' : `${player.overall} de nota geral`} icon="star-outline" selected />
              <Chip label={positionNames[player.position]} icon="shirt-outline" />
              {player.legend ? <Chip label="Lenda" icon="trophy-outline" selected /> : null}
            </View>
          </View>
        ) : null}
      </HighlightCard>

      <Card style={styles.section}>
        <AppText variant="subtitle">Em qual posição ele entra?</AppText>
        <AppText variant="caption">
          {fits ? (state.config.hideOveralls ? 'Toque numa vaga livre. Fora da posição dele, a nota cai (o quanto aparece na vaga).' : 'Toque numa vaga livre. Fora da posição dele, a nota cai.') : `Não tem mais vaga de ${positionNames[player.position].toLowerCase()}: em outra posição ele perde nota.`}
        </AppText>
        <CoachLine build={build} />
        <Pitch build={build} candidate={player} onPick={onPlace} disabled={roulette.rolling} hidden={state.config.hideOveralls} />
        <RatingsRow build={build} hidden={state.config.hideOveralls} />
      </Card>

      {rerollsLeft > 0 ? (
        <AppButton
          label={`Pular este jogador (${rerollsLeft} ${rerollsLeft === 1 ? 'restante' : 'restantes'})`}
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

function TeamSummary({ team, build, title }: { team: string; build: TeamBuild; title?: string }) {
  const ratings = teamRatings(build);
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{title ?? team}</AppText>
      <CoachLine build={build} />
      <Pitch build={build} />
      <RatingsRow build={build} />
      {ratings.best ? <AppText variant="caption" align="center">{`Craque do time: ${ratings.best.name} (${ratings.best.overall})`}</AppText> : null}
    </Card>
  );
}

function Trade({ state, send }: { state: TeamState; send: (action: TeamAction) => void }) {
  const from = state.players[0];
  const [to, setTo] = useState(state.players[1]);
  const [give, setGive] = useState(0);
  const [take, setTake] = useState(0);
  const offer = state.offer;
  if (offer) return <Card style={styles.section}>
    <AppText variant="subtitle">{offer.to}, aceita a troca?</AppText>
    <AppText>{offer.from} oferece {state.teams[offer.from].lineup[offer.give]?.name} por {state.teams[offer.to].lineup[offer.take]?.name}. Cada um ocupa a vaga do outro.</AppText>
    <AppButton label="Aceitar" onPress={() => send({ type: "RESPOND", accept: true })} />
    <AppButton label="Recusar" variant="secondary" onPress={() => send({ type: "RESPOND", accept: false })} />
  </Card>;
  const a = state.teams[from].lineup, b = state.teams[to].lineup;
  const duplicate = a.some(p => p?.id === b[take]?.id) || b.some(p => p?.id === a[give]?.id);
  return <Card style={styles.section}>
    <ChoiceChips label={from + " oferece"} options={a.map((_, i) => i)} value={give} format={i => a[i]?.name ?? ""} onChange={setGive} />
    <ChoiceChips label="Negociar com" options={state.players.slice(1)} value={to} onChange={setTo} />
    <ChoiceChips label="Em troca de" options={b.map((_, i) => i)} value={take} format={i => b[i]?.name ?? ""} onChange={setTake} />
    <AppButton label={duplicate ? "Escolha atletas que não se repetem" : "Propor troca"} disabled={duplicate} onPress={() => send({ type: "OFFER", from, to, give, take })} />
  </Card>;
}

function LineupsStep({ state, onNext, onCup }: { state: TeamState; onNext: () => void; onCup: () => void }) {
  const solo = state.players.length === 1;
  const order = useMemo(() => [...state.players].sort((a, b) => teamRatings(state.teams[b]).overall - teamRatings(state.teams[a]).overall), [state]);
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect('reveal');
  }, []);
  if (solo) {
    const team = state.players[0];
    const ratings = teamRatings(state.teams[team]);
    return (
      <>
        <HighlightCard label="Nota geral do seu time" value={String(ratings.overall)} tone="accent">
          <AppText align="center">{overallVerdict(ratings.overall)}</AppText>
        </HighlightCard>
        <Card style={styles.section}>
          <AppText variant="subtitle">Leve o time para a copa</AppText>
          <AppText>16 times, 4 grupos. Passe da fase de grupos e vença o mata-mata contra a IA para ser campeão.</AppText>
          <AppButton
            label="Disputar a copa"
            icon="trophy-outline"
            onPress={() => {
              void playSoundEffect('start');
              onCup();
            }}
          />
        </Card>
        <TeamSummary team={team} build={state.teams[team]} title="Seu time" />
        <AppButton label="Terminar sem copa" icon="flag-outline" variant="secondary" onPress={onNext} />
      </>
    );
  }
  return (
    <>
      <HighlightCard label="Times escalados" value="Bola rolando!" tone="accent">
        {order.map((team) => (
          <AppText key={team} align="center">{`${team}: ${teamRatings(state.teams[team]).overall} de nota geral`}</AppText>
        ))}
      </HighlightCard>
      {order.map((team) => (
        <TeamSummary key={team} team={team} build={state.teams[team]} />
      ))}
      <AppButton label={state.players.length === 2 ? 'Começar a partida' : 'Começar o campeonato'} icon="football-outline" onPress={onNext} />
    </>
  );
}

function overallVerdict(overall: number) {
  if (overall >= 88) return 'Time de Copa do Mundo. Ninguém segura!';
  if (overall >= 84) return 'Time de Champions. Dá para sonhar alto.';
  if (overall >= 80) return 'Time competitivo, briga lá em cima.';
  if (overall >= 74) return 'Time mediano. Faltou sorte na roleta.';
  return 'Vai ter que treinar muito para escapar do rebaixamento.';
}

// ---------- match ----------

const MATCH_SECONDS = 20;

/** Game clock from 0 to 90 over MATCH_SECONDS; `skip` jumps to the end. */
function useMatchClock(key: string) {
  const [minute, setMinute] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => {
    setMinute(0);
    const started = Date.now();
    timer.current = setInterval(() => {
      const value = Math.min(90, Math.floor(((Date.now() - started) / 1000 / MATCH_SECONDS) * 90));
      setMinute(value);
      if (value >= 90 && timer.current) clearInterval(timer.current);
    }, 200);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [key]);
  return {
    minute,
    skip: () => {
      if (timer.current) clearInterval(timer.current);
      setMinute(90);
    }
  };
}

function scoreAt(match: MatchResult, minute: number) {
  const goals = match.events.filter((event) => event.kind === 'goal' && event.minute <= minute);
  return { home: goals.filter((event) => event.team === match.home).length, away: goals.filter((event) => event.team === match.away).length };
}

function eventText(event: MatchResult['events'][number]) {
  if (event.kind === 'goal') return `GOL! ${event.player} marca para ${event.team}`;
  if (event.kind === 'save') return `${event.keeper ?? 'O goleiro'} defende a finalização de ${event.player}`;
  return `${event.player} finaliza para fora`;
}

function Scoreline({ match, minute }: { match: MatchResult; minute: number }) {
  const score = scoreAt(match, minute);
  return (
    <View style={styles.scoreline}>
      <AppText variant="subtitle" align="right" style={styles.flex} numberOfLines={2}>
        {match.home}
      </AppText>
      <AppText variant="title" tone="accent">{`${score.home} x ${score.away}`}</AppText>
      <AppText variant="subtitle" style={styles.flex} numberOfLines={2}>
        {match.away}
      </AppText>
    </View>
  );
}

function PenaltyRow({ label, kicks }: { label: string; kicks: boolean[] }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.coachLine}>
      <AppText variant="caption" style={styles.penaltyLabel} numberOfLines={1}>
        {label}
      </AppText>
      {kicks.map((scored, index) => (
        <Ionicons key={index} name={scored ? 'checkmark-circle' : 'close-circle'} size={20} color={scored ? colors.success : colors.danger} />
      ))}
    </View>
  );
}

/** Clock of the matches on screen, with the goal and final whistle sounds. */
function useMatchPlayback(matches: MatchResult[], key: string) {
  const clock = useMatchClock(key);
  const finished = clock.minute >= 90;
  const lastGoals = useRef(0);
  const goalsSoFar = matches.reduce((sum, match) => {
    const score = scoreAt(match, clock.minute);
    return sum + score.home + score.away;
  }, 0);
  useEffect(() => {
    if (goalsSoFar > lastGoals.current) {
      void hapticSuccess();
      void playSoundEffect('correct');
    }
    lastGoals.current = goalsSoFar;
  }, [goalsSoFar]);
  useEffect(() => {
    lastGoals.current = 0;
  }, [key]);
  useEffect(() => {
    if (finished) void playSoundEffect('timeUp');
  }, [finished]);
  return { minute: clock.minute, skip: clock.skip, finished };
}

/** One match being played. `narrated` shows every play, otherwise only the last goal. */
function MatchCard({ match, minute, narrated, showWinner }: { match: MatchResult; minute: number; narrated: boolean; showWinner: boolean }) {
  const finished = minute >= 90;
  const events = match.events.filter((event) => event.minute <= minute);
  const lastGoal = events.filter((event) => event.kind === 'goal').pop();
  return (
    <Card style={styles.section}>
      <Scoreline match={match} minute={minute} />
      {narrated ? (
        <View style={styles.feed}>
          {[...events].reverse().map((event, index) => (
            <AppText key={`${event.minute}-${index}`} tone={event.kind === 'goal' ? 'accent' : 'muted'} variant={event.kind === 'goal' ? 'body' : 'caption'}>
              {`${event.minute}' ${eventText(event)}`}
            </AppText>
          ))}
          {minute < 3 ? <AppText variant="caption">Começa a partida!</AppText> : null}
        </View>
      ) : lastGoal ? (
        <AppText variant="caption" align="center">{`${lastGoal.minute}' Gol de ${lastGoal.player}`}</AppText>
      ) : null}
      {finished && match.penalties ? (
        <View style={styles.section}>
          <AppText variant="subtitle" align="center">
            Pênaltis
          </AppText>
          <PenaltyRow label={match.home} kicks={match.penalties.home} />
          <PenaltyRow label={match.away} kicks={match.penalties.away} />
        </View>
      ) : null}
      {finished && showWinner && match.winner ? <AppText variant="title" align="center" tone="accent">{`${match.winner} venceu!`}</AppText> : null}
    </Card>
  );
}

function MatchStep({ state, onNext }: { state: TeamState; onNext: () => void }) {
  const matches = roundMatches(state);
  const { minute, skip, finished } = useMatchPlayback(matches, `round:${state.round}`);
  const league = state.players.length > 2;
  const isLast = state.round + 1 >= state.rounds;

  return (
    <>
      {league ? <RoundBadge round={state.round + 1} total={state.rounds} /> : null}
      <AppText variant="eyebrow" align="center">
        {finished ? 'Fim de jogo' : `${minute}'`}
      </AppText>
      {matches.map((match) => (
        <MatchCard key={match.id} match={match} minute={minute} narrated={matches.length === 1} showWinner={!league} />
      ))}
      {league && finished ? <LeagueTable state={state} upToRound={state.round} /> : null}
      {finished ? (
        <AppButton label={isLast ? 'Ver resultado final' : 'Próxima rodada'} icon="arrow-forward-outline" onPress={onNext} />
      ) : (
        <AppButton label="Pular para o fim" icon="play-forward-outline" variant="secondary" onPress={skip} />
      )}
    </>
  );
}

function LeagueTable({ state, upToRound }: { state: TeamState; upToRound?: number }) {
  return <TableCard title="Tabela" rows={leagueTable(state, upToRound)} />;
}

/** Standings. `highlight` marks one team and `through` how many go to the next stage. */
function TableCard({ title, rows, highlight, through }: { title: string; rows: TableRow[]; highlight?: string; through?: number }) {
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{title}</AppText>
      <View style={styles.tableRow}>
        <AppText variant="caption" style={styles.flex}>
          Time
        </AppText>
        {['P', 'J', 'V', 'SG'].map((label) => (
          <AppText key={label} variant="caption" align="center" style={styles.tableCell}>
            {label}
          </AppText>
        ))}
      </View>
      {rows.map((row, index) => (
        <View key={row.team} style={styles.tableRow}>
          <AppText style={styles.flex} numberOfLines={1} tone={row.team === highlight ? 'accent' : 'muted'}>{`${index + 1}. ${row.team}`}</AppText>
          {[row.points, row.played, row.won, row.goalsFor - row.goalsAgainst].map((value, cell) => (
            <AppText key={cell} align="center" style={styles.tableCell} tone={cell === 0 ? 'accent' : 'default'}>
              {String(value)}
            </AppText>
          ))}
        </View>
      ))}
      {through ? <AppText variant="caption">{`Os ${through} primeiros passam de fase.`}</AppText> : null}
    </Card>
  );
}

// ---------- solo cup ----------

function rivalOf(match: MatchResult, team: string) {
  return match.home === team ? match.away : match.home;
}

function scoreText(match: MatchResult) {
  const made = (kicks: boolean[]) => kicks.filter(Boolean).length;
  const penalties = match.penalties ? ` (${made(match.penalties.home)} x ${made(match.penalties.away)} nos pênaltis)` : '';
  return `${match.home} ${match.homeGoals} x ${match.awayGoals} ${match.away}${penalties}`;
}

/** Results of one knockout stage, or the matches still to play. */
function StageCard({ cup, stage, team, played }: { cup: Cup; stage: number; team: string; played: boolean }) {
  return (
    <Card style={styles.section}>
      <AppText variant="subtitle">{CUP_STAGES[stage]}</AppText>
      {stageMatches(cup, stage).map((match) => (
        <AppText key={match.id} tone={match.home === team || match.away === team ? 'accent' : 'muted'}>
          {played ? scoreText(match) : `${match.home} x ${match.away}`}
        </AppText>
      ))}
    </Card>
  );
}

/** Before each match: the rival, the tables or the bracket so far. */
function CupStep({ cup, team, onNext }: { cup: Cup; team: string; onNext: () => void }) {
  const [showRival, setShowRival] = useState(false);
  useEffect(() => setShowRival(false), [cup.step, cup.number]);
  const match = cupMatchOf(cup, team);
  if (!match) return null;
  const rival = rivalOf(match, team);
  const own = teamRatings(cup.teams[team]);
  const other = teamRatings(cup.teams[rival]);
  const inGroups = cup.step < CUP_GROUP_ROUNDS;
  const compare = [
    { label: 'Nota geral', own: own.overall, other: other.overall },
    { label: 'Ataque', own: own.ataque, other: other.ataque },
    { label: 'Meio', own: own.meio, other: other.meio },
    { label: 'Defesa', own: own.defesa, other: other.defesa }
  ];
  return (
    <>
      <RoundBadge round={cup.step + 1} total={CUP_STAGES.length} label={cup.number > 1 ? `${cup.number}ª copa` : 'Copa'} />
      <HighlightCard label={CUP_STAGES[cup.step]} value={rival} tone="accent">
        <View style={styles.compare}>
          {compare.map((row) => (
            <View key={row.label} style={styles.tableRow}>
              <AppText variant="subtitle" align="center" tone={row.own >= row.other ? 'accent' : 'default'} style={styles.flex}>
                {String(row.own)}
              </AppText>
              <AppText variant="caption" align="center" style={styles.flex}>
                {row.label}
              </AppText>
              <AppText variant="subtitle" align="center" tone={row.other >= row.own ? 'accent' : 'default'} style={styles.flex}>
                {String(row.other)}
              </AppText>
            </View>
          ))}
          <View style={styles.tableRow}>
            <AppText variant="caption" align="center" style={styles.flex}>
              {team}
            </AppText>
            <View style={styles.flex} />
            <AppText variant="caption" align="center" style={styles.flex}>
              {rival}
            </AppText>
          </View>
        </View>
      </HighlightCard>
      <AppButton label="Jogar a partida" icon="football-outline" onPress={onNext} />
      <AppButton label={showRival ? 'Esconder o adversário' : 'Ver o time adversário'} icon="people-outline" variant="secondary" onPress={() => setShowRival((value) => !value)} />
      {showRival ? <TeamSummary team={rival} build={cup.teams[rival]} /> : null}
      {inGroups ? (
        CUP_GROUP_NAMES.map((name, group) => <TableCard key={name} title={`Grupo ${name}`} rows={groupTable(cup, group, cup.step - 1)} highlight={team} through={group === 0 ? 2 : undefined} />)
      ) : (
        <>
          <StageCard cup={cup} stage={cup.step} team={team} played={false} />
          {Array.from({ length: cup.step - CUP_GROUP_ROUNDS }, (_, index) => cup.step - 1 - index).map((stage) => (
            <StageCard key={stage} cup={cup} stage={stage} team={team} played />
          ))}
          <TableCard title="Grupo A" rows={groupTable(cup, 0)} highlight={team} through={2} />
        </>
      )}
    </>
  );
}

function CupMatchStep({ cup, team, onNext }: { cup: Cup; team: string; onNext: () => void }) {
  const match = cupMatchOf(cup, team);
  const matches = useMemo(() => (match ? [match] : []), [match]);
  const { minute, skip, finished } = useMatchPlayback(matches, `cup:${cup.number}:${cup.step}`);
  if (!match) return null;
  const knockout = cup.step >= CUP_GROUP_ROUNDS;
  const out = cup.step >= lastStageOf(cup, team);
  const champion = cup.champion === team && out;
  const groupsOver = cup.step === CUP_GROUP_ROUNDS - 1;
  const news = champion
    ? 'É campeão!'
    : knockout
      ? out
        ? 'Fim da linha na copa.'
        : `Classificado! Próxima fase: ${CUP_STAGES[cup.step + 1]}.`
      : groupsOver
        ? out
          ? 'Não deu: o time ficou fora do mata-mata.'
          : 'Classificado para as quartas de final!'
        : undefined;
  const others = stageMatches(cup).filter((item) => item.id !== match.id);
  return (
    <>
      <RoundBadge round={cup.step + 1} total={CUP_STAGES.length} label={CUP_STAGES[cup.step]} />
      <AppText variant="eyebrow" align="center">
        {finished ? 'Fim de jogo' : `${minute}'`}
      </AppText>
      <MatchCard match={match} minute={minute} narrated showWinner={knockout} />
      {finished ? (
        <>
          {news ? (
            <AppText variant="subtitle" align="center" tone={out && !champion ? 'danger' : 'success'}>
              {news}
            </AppText>
          ) : null}
          <AppButton label={champion ? 'Levantar a taça' : out ? 'Ver como terminou' : 'Continuar'} icon={champion ? 'trophy-outline' : 'arrow-forward-outline'} onPress={onNext} />
          {!knockout ? <TableCard title="Grupo A" rows={groupTable(cup, 0, cup.step)} highlight={team} through={2} /> : null}
          {others.length > 0 ? (
            <Card style={styles.section}>
              <AppText variant="subtitle">Outros jogos</AppText>
              {others.map((item) => (
                <AppText key={item.id} variant="caption">
                  {scoreText(item)}
                </AppText>
              ))}
            </Card>
          ) : null}
        </>
      ) : (
        <AppButton label="Pular para o fim" icon="play-forward-outline" variant="secondary" onPress={skip} />
      )}
    </>
  );
}

function CupFinalStep({ cup, team, onNewCup, onPlayAgain, onChangeSettings }: { cup: Cup; team: string; onNewCup: () => void; onPlayAgain: () => void; onChangeSettings: () => void }) {
  const { colors } = useAppTheme();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const champion = cup.champion === team;
  const path = cup.matches.filter((match) => match.home === team || match.away === team);
  useEffect(() => {
    void hapticSuccess();
    void playSoundEffect(champion ? 'victory' : 'reveal');
  }, [champion]);
  return (
    <>
      <View onLayout={(event) => setArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
        <HighlightCard label={champion ? 'A taça é sua' : 'Fim da copa'} value={cupVerdict(cup, team)} tone={champion ? 'accent' : 'default'}>
          <View style={styles.center}>
            <Ionicons name={champion ? 'trophy' : 'ribbon-outline'} size={champion ? 96 : 56} color={champion ? colors.amber : colors.mutedStrong} />
            {champion ? null : <AppText align="center">{`Campeão: ${cup.champion}`}</AppText>}
          </View>
        </HighlightCard>
        {champion && area.width > 0 ? <Confetti width={area.width} height={area.height * 1.6} count={60} delay={200} /> : null}
      </View>
      <Card style={styles.section}>
        <AppText variant="subtitle">Sua campanha</AppText>
        {path.map((match) => (
          <View key={match.id}>
            <AppText variant="caption">{CUP_STAGES[match.round]}</AppText>
            <AppText tone={match.winner === team ? 'accent' : 'muted'}>{scoreText(match)}</AppText>
          </View>
        ))}
      </Card>
      <AppButton label="Disputar outra copa com este time" icon="trophy-outline" onPress={onNewCup} />
      <AppButton label="Montar outro time" icon="refresh-outline" variant="secondary" onPress={onPlayAgain} />
      <AppButton label="Alterar regras" icon="options-outline" variant="secondary" onPress={onChangeSettings} />
      <AppButton label="Sair" icon="exit-outline" variant="ghost" onPress={() => router.back()} />
      <TeamSummary team={team} build={cup.teams[team]} title="Seu time" />
    </>
  );
}

const seasonKey = 'groupgames:monte-time:temporadas';
function Season({ state }: { state: TeamState }) {
  const [history, setHistory] = useState<Array<{ seed: number; result: string }>>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(seasonKey).then(raw => {
      if (active && raw) setHistory(JSON.parse(raw));
    }).catch(() => setError(true));
    return () => { active = false; };
  }, []);
  async function save() {
    const result = finalRanking(state).map(row => row.position + 'º ' + row.playerId).join(' • ');
    const next = [{ seed: state.seed, result }, ...history.filter(h => h.seed !== state.seed)].slice(0, 10);
    try {
      await AsyncStorage.setItem(seasonKey, JSON.stringify(next));
      setHistory(next);
      setError(false);
    } catch { setError(true); }
  }
  const saved = history.some(item => item.seed === state.seed);
  return <Card style={styles.section}>
    <AppButton variant="secondary" disabled={saved} label={saved ? "Temporada salva" : "Salvar classificação neste celular"} onPress={() => void save()} />
    {error ? <AppText>Não foi possível acessar o histórico.</AppText> : null}
    {history.map(item => <AppText key={item.seed}>{item.result}</AppText>)}
  </Card>;
}

function FinalStep({ state, onPlayAgain, onChangeSettings }: { state: TeamState; onPlayAgain: () => void; onChangeSettings: () => void }) {
  const solo = state.players.length === 1;
  const rows = finalRanking(state);
  const champion = rows.filter(row => row.position === 1).length === 1 ? rows[0]?.playerId : undefined;
  const build = champion ? state.teams[champion] : undefined;
  return (
    <FinalPanel
      rows={solo ? undefined : rows} highlights={bestHighlight('Melhor nota geral', state.players.map(playerId => ({ playerId, value: teamRatings(state.teams[playerId]).overall })), 'de nota')}
      onPlayAgain={onPlayAgain}
      onChangeSettings={onChangeSettings}
      subtitle={solo ? undefined : state.players.length === 2 ? 'Quem levou a partida:' : 'Classificação final do campeonato:'}
    >
      {build && champion ? <TeamSummary team={champion} build={build} title={solo ? `Seu time: ${teamRatings(build).overall} de nota geral` : `Time campeão: ${champion}`} /> : null}
      {!solo && state.players.length > 2 ? <LeagueTable state={state} /> : null}
      {!solo ? <Season state={state} /> : null}
    </FinalPanel>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  spinCard: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.lg },
  center: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  portrait: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoFrame: { justifyContent: 'flex-start' },
  pitch: { borderWidth: 1, borderRadius: 16, paddingVertical: spacing.sm, gap: spacing.sm, overflow: 'hidden' },
  pitchLine: { position: 'absolute', left: 0, right: 0, top: '50%', height: 1 },
  pitchRow: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-start' },
  slot: { alignItems: 'center', gap: 2 },
  slotName: { fontSize: 11, lineHeight: 14 },
  slotButton: { borderWidth: 2, borderRadius: 12, padding: 1 },
  ratingBadge: { borderRadius: 8, paddingHorizontal: 5 },
  ratings: { flexDirection: 'row', justifyContent: 'space-around' },
  ratingItem: { alignItems: 'center', minWidth: 60 },
  coachLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  scoreline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  feed: { gap: 4 },
  penaltyLabel: { width: 110 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tableCell: { width: 34 },
  compare: { alignSelf: 'stretch', gap: spacing.xs },
  flex: { flex: 1 }
});

