import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AppText, Card, GameScreen } from '../../components/ui';
import { isActor, isHiddenFrom, isInUnit, type TurnGate } from '../../games/engine/types';
import type { OnlineRoomService } from '../firebase/roomService';
import type { OnlineParticipant } from '../types';
import { choiceMutation, isPresent, parseJson, type MatchMutation, type OnlineMatch } from './sync';
import { spacing, useAppTheme } from '../../styles/theme';
import type { SharedCommand } from '../secure/shared';
import { SecureBallotPanel } from './SecureBallotPanel';

type TurnFn = (state: never) => TurnGate | undefined;

export type OnlineMatchValue = {
  roomId: string;
  uid: string;
  myName: string;
  isHost: boolean;
  match: OnlineMatch;
  /** Player names in the room, in join order: the roster every game screen uses online. */
  players: string[];
  canAct: boolean;
  /** `parallel`: the change is valid even if somebody else changed the match meanwhile. */
  mutate: (mutation: MatchMutation, parallel?: boolean) => void;
  sendSecure: (command: SharedCommand) => Promise<boolean>;
  /** True when that player left the room or has not been seen for a while. */
  isAway: (player: string) => boolean;
  registerTurn: (turn: TurnFn | undefined) => void;
  /** Called when someone taps while it isn't their turn. */
  notifyBlocked: () => void;
};

const NO_ACTORS: string[] = [];

const OnlineMatchContext = createContext<OnlineMatchValue | null>(null);

/** The online match this screen is part of, or null when playing on one phone. */
export function useOnlineMatch() {
  return useContext(OnlineMatchContext);
}

/** Online only: my name in the room. */
export function useOnlineSeat() {
  const online = useContext(OnlineMatchContext);
  return online ? { myName: online.myName } : null;
}

/**
 * A small choice made before the match starts (e.g. a game's mode). Offline it's plain state;
 * online the host's choice is shared with every phone.
 */
export function useSyncedChoice<T extends string>(key: string): [T | undefined, (value: T | undefined) => void] {
  const online = useContext(OnlineMatchContext);
  const [local, setLocal] = useState<T>();
  const synced = online?.match.choices[key] as T | undefined;
  const set = useCallback(
    (value: T | undefined) => {
      if (!online) return setLocal(value);
      if (online.isHost) online.mutate(choiceMutation(key, value));
    },
    [key, online]
  );
  return [online ? synced : local, set];
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

type ProviderProps = {
  roomId: string;
  uid: string;
  myName: string;
  isHost: boolean;
  match: OnlineMatch;
  participants: OnlineParticipant[];
  connection?: 'connected' | 'reconnecting';
  service: OnlineRoomService;
  children: ReactNode;
};

export function OnlineMatchProvider({ roomId, uid, myName, isHost, match, participants, connection, service, children }: ProviderProps) {
  const { colors } = useAppTheme();
  const [turnFn, setTurnFn] = useState<TurnFn>();
  const [takeover, setTakeover] = useState<string>();
  const [toast, setToast] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  const matchRef = useRef(match);
  matchRef.current = match;
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(undefined), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const playersKey = participants
    .filter((participant) => participant.status !== 'left')
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((participant) => participant.name)
    .join('\n');
  const players = useMemo(() => (playersKey ? playersKey.split('\n') : []), [playersKey]);
  const state = useMemo(() => parseJson<unknown>(match.stateJson), [match.stateJson]);
  const gate = useMemo(() => (turnFn && state !== undefined ? turnFn(state as never) : undefined), [state, turnFn]);
  const tookOver = Boolean(takeover && gate?.actors && takeover === (gate.actors ?? []).join('|'));
  const canAct = match.secure ? isHost : tookOver || isActor(gate, myName);
  const hidden = state !== undefined && !tookOver && isHiddenFrom(gate, myName);
  const waitingForHost = state === undefined && !isHost;
  const actorNames = gate?.actors ?? NO_ACTORS;

  const actorsAway =
    actorNames.length > 0 &&
    actorNames.every((unit) => {
      const members = participants.filter((participant) => isInUnit(unit, participant.name));
      return members.length === 0 || members.every((participant) => !isPresent(participant, now));
    });

  const mutate = useCallback(
    (mutation: MatchMutation, parallel = false) => {
      if (connection === 'reconnecting') { setToast('Reconectando à sala. Aguarde a conexão voltar.'); return; }
      const expected = matchRef.current;
      const seen = parallel ? null : expected.seq;
      queueRef.current = queueRef.current.then(async () => {
        try {
          const result = await service.mutateMatch(roomId, seen, mutation, expected);
          if (!result.ok) setToast(result.message);
          void result.confirmed?.then((confirmed) => {
            if (!confirmed.ok && confirmed.code !== 'stale') setToast(confirmed.message);
          });
        } catch {
          setToast('Sem conexão. Tente de novo.');
        }
      });
    },
    [connection, roomId, service]
  );

  const isAway = useCallback((player: string) => !participants.some((participant) => participant.name === player && isPresent(participant, now)), [now, participants]);
  const sendSecure = useCallback(async (command: SharedCommand) => {
    if (connection === 'reconnecting') { setToast('Reconectando à sala.'); return false; }
    try {
      const result = await service.sendSharedCommand(roomId, command, matchRef.current);
      if (!result.ok) setToast(result.message);
      return result.ok;
    } catch { setToast('Sem conexão. Tente de novo.'); return false; }
  }, [connection, roomId, service]);

  const registerTurn = useCallback((turn: TurnFn | undefined) => setTurnFn(() => turn), []);
  const notifyBlocked = useCallback(() => setToast(actorNames.length > 0 ? `Agora é a vez de ${joinNames(actorNames)}.` : 'Aguarde a sua vez.'), [actorNames]);

  const value = useMemo<OnlineMatchValue>(
    () => ({ roomId, uid, myName, isHost, match, players, canAct, mutate, sendSecure, isAway, registerTurn, notifyBlocked }),
    [canAct, isAway, isHost, match, mutate, sendSecure, myName, notifyBlocked, players, registerTurn, roomId, uid]
  );

  return (
    <OnlineMatchContext.Provider value={value}>
      <View style={styles.flex}>
        <View style={[styles.flex, (hidden || waitingForHost || Boolean(match.ballot)) && styles.gone]}>{children}</View>
        {match.ballot ? <SecureBallotPanel key={match.ballot.key} ballot={match.ballot} uid={uid} isHost={isHost} participants={participants} now={now} send={sendSecure} /> : null}
        {waitingForHost ? (
          <WaitPanel icon="options-outline" title="O anfitrião está escolhendo as opções" text="A partida começa no seu celular assim que ele tocar em Começar." />
        ) : null}
        {hidden && !match.ballot ? (
          <WaitPanel
            icon="eye-off-outline"
            title={gate?.waitTitle ?? `Vez de ${joinNames(actorNames)}`}
            text={gate?.waitText ?? 'Aguarde a sua vez.'}
            action={actorsAway ? { label: `Jogar no lugar de ${joinNames(actorNames)}`, onPress: () => setTakeover(actorNames.join('|')) } : undefined}
          />
        ) : null}
        {!hidden && !waitingForHost && !match.ballot && gate?.actors && !canAct ? (
          <View pointerEvents="box-none" style={styles.bannerWrap}>
            <View style={[styles.banner, { backgroundColor: colors.surfaceStrong, borderColor: colors.border }]}>
              <Ionicons name="hourglass-outline" size={16} color={colors.accent} />
              <AppText variant="caption">{`Vez de ${joinNames(actorNames)}`}</AppText>
              {actorsAway ? (
                <Pressable accessibilityRole="button" onPress={() => setTakeover(actorNames.join('|'))} hitSlop={8}>
                  <AppText variant="caption" tone="accent">
                    · Jogar no lugar
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}
        {toast || connection === 'reconnecting' ? (
          <View pointerEvents="none" style={styles.toastWrap}>
            <View style={[styles.banner, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
              <AppText variant="caption">{toast ?? 'Reconectando… Sua partida continua salva na sala.'}</AppText>
            </View>
          </View>
        ) : null}
      </View>
    </OnlineMatchContext.Provider>
  );
}

function WaitPanel({ icon, title, text, action }: { icon: 'options-outline' | 'eye-off-outline'; title: string; text: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useAppTheme();
  return (
    <View style={StyleSheet.absoluteFill}>
      <GameScreen center>
        <Card style={styles.wait}>
          <View style={[styles.waitIcon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name={icon} size={30} color={colors.accentText} />
          </View>
          <AppText variant="title" align="center">
            {title}
          </AppText>
          <AppText align="center">{text}</AppText>
        </Card>
        {action ? <AppButton label={action.label} icon="swap-horizontal-outline" variant="secondary" onPress={action.onPress} /> : null}
        <AppButton label="Voltar à sala" icon="arrow-back-outline" variant="ghost" onPress={() => router.back()} />
      </GameScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gone: { display: 'none' },
  wait: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  waitIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  bannerWrap: { position: 'absolute', left: 0, right: 0, bottom: spacing.lg, alignItems: 'center' },
  toastWrap: { position: 'absolute', left: 0, right: 0, top: spacing.xl * 2, alignItems: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
