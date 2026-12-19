import {
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { getAnonymousIdentity as defaultIdentity, type OnlineIdentity } from '../../config/firebase';
import { normalizeGameId } from '../../games/registry';
import { getOnlineGameAdapter } from '../../games/online/registry';
import { createCompositeUnsubscribe } from '../listeners';
import { clearLastOnlineSession, saveLastOnlineSession } from '../localSession';
import { canJoinRoom, canStartGame, chooseNextHost, cleanPlayerName, DEFAULT_MAX_ONLINE_PARTICIPANTS, generateRoomCode, normalizeRoomCode } from '../model/roomRules';
import { applyMutation, emptyMatch, isEngineOnlineGame, nextHostCandidate, normalizeMatch, type MatchMutation, type OnlineMatch } from '../match/sync';
import { createPresenceTracker, withLivePresence, type LivePresence } from '../presence';
import type { RoomPresenceService } from './presenceService';
import type { OnlineCommandResult, OnlineGameAction, OnlineGameEnvelope, OnlineGameId, OnlineParticipant, OnlineRoom, OnlineRoomSnapshot } from '../types';

/** A match change applied on this phone; `confirmed` tells whether the server kept it. */
export type MatchWriteResult = OnlineCommandResult & { confirmed?: Promise<OnlineCommandResult> };

/** Only the fields of the match that changed (plus seq and recent), so each tap sends little. */
export function matchFieldUpdates(before: OnlineMatch, after: OnlineMatch): Record<string, unknown> {
  const updates: Record<string, unknown> = {};
  (Object.keys(after) as (keyof OnlineMatch)[]).forEach((key) => {
    if (key === 'seq' || key === 'recent' || before[key] !== after[key]) updates[`match.${key}`] = after[key];
  });
  return updates;
}

type FirestoreRoom = Omit<OnlineRoom, 'createdAt' | 'updatedAt' | 'endedAt'> & {
  createdAt?: { toMillis: () => number };
  updatedAt?: { toMillis: () => number };
  endedAt?: { toMillis: () => number };
};

type FirestoreParticipant = Omit<OnlineParticipant, 'joinedAt' | 'lastSeenAt'> & {
  joinedAt?: { toMillis: () => number };
  lastSeenAt?: { toMillis: () => number };
};

export type OnlineRoomService = {
  createRoom: (playerName: string) => Promise<{ roomId: string; code: string; uid: string }>;
  joinRoom: (code: string, playerName: string) => Promise<{ roomId: string; code: string; uid: string } | OnlineCommandResult>;
  reconnect: (roomId: string, playerName: string) => Promise<OnlineCommandResult>;
  leaveRoom: (roomId: string) => Promise<void>;
  endRoom: (roomId: string) => Promise<OnlineCommandResult>;
  selectGame: (roomId: string, gameId: OnlineGameId) => Promise<OnlineCommandResult>;
  startGame: (roomId: string, gameId: OnlineGameId, config?: unknown) => Promise<OnlineCommandResult>;
  sendGameAction: (roomId: string, action: OnlineGameAction) => Promise<OnlineCommandResult>;
  watchRoom: (roomId: string, callback: (snapshot?: OnlineRoomSnapshot) => void) => Unsubscribe;
  watchPrivateState: (roomId: string, uid: string, callback: (state?: unknown) => void) => Unsubscribe;
  heartbeat: (roomId: string) => Promise<void>;
  /** Keeps my live connection registered in the room until the returned function is called. */
  joinPresence: (roomId: string, uid: string) => Unsubscribe;
  /** True when live presence (Realtime Database) is set up, so the heartbeat can be slower. */
  hasLivePresence: boolean;
  /** Marks me as away (app in background). The next heartbeat puts me back online. */
  markAway: (roomId: string) => Promise<void>;
  /** Engine games: opens the match (host); the host then picks the settings inside the game. */
  startMatch: (roomId: string, gameId: OnlineGameId) => Promise<OnlineCommandResult>;
  /** Engine games: applies a change to the match (any player). `seenSeq` null = parallel action, never refused as stale. */
  mutateMatch: (roomId: string, seenSeq: number | null, mutation: MatchMutation) => Promise<MatchWriteResult>;
  /** Ends the current match and brings everyone back to the lobby. */
  backToLobby: (roomId: string) => Promise<OnlineCommandResult>;
  /** Takes over as host when the host has been gone for a while. */
  claimHostIfNeeded: (roomId: string) => Promise<boolean>;
};

/** Rooms are temporary: every document expires a day after its last write, and a Firestore TTL policy deletes it. */
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

/** How many times a refused parallel action is tried again (12 players can act at once). */
const REDO_ATTEMPTS = 12;

export function roomExpiry(now = Date.now()) {
  return Timestamp.fromMillis(now + ROOM_TTL_MS);
}

function toMillis(value: { toMillis: () => number } | undefined) {
  return value?.toMillis() ?? Date.now();
}

/**
 * Game states of the older 5 online games are stored as JSON text. Firestore refuses `undefined`
 * values and nested arrays (e.g. Adivinhe a Nota's pairs), which those states use.
 * Reading also accepts states written before as plain maps.
 */
function packState(value: unknown) {
  return JSON.stringify(value ?? null);
}

function unpackState(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

function packGameState(gameState: OnlineGameEnvelope) {
  return { ...gameState, publicState: packState(gameState.publicState) };
}

function unpackGameState(gameState: OnlineGameEnvelope | null | undefined): OnlineGameEnvelope | undefined {
  if (!gameState) return undefined;
  return { ...gameState, publicState: unpackState(gameState.publicState) };
}

function mapRoom(id: string, data: FirestoreRoom): OnlineRoom {
  return {
    id,
    code: data.code,
    hostUid: data.hostUid,
    status: data.status,
    selectedGameId: data.selectedGameId,
    maxParticipants: data.maxParticipants,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    endedAt: data.endedAt ? toMillis(data.endedAt) : undefined,
    gameState: unpackGameState(data.gameState),
    gameConfig: data.gameConfig,
    match: data.match ?? undefined,
  };
}

function mapParticipant(uid: string, data: FirestoreParticipant): OnlineParticipant {
  return {
    uid,
    name: data.name,
    isHost: data.isHost,
    status: data.status,
    joinedAt: toMillis(data.joinedAt),
    lastSeenAt: toMillis(data.lastSeenAt),
  };
}

async function getRoomParticipants(db: Firestore, roomId: string) {
  const snapshot = await getDocs(collection(db, 'rooms', roomId, 'participants'));
  return snapshot.docs.map((participantDoc) => mapParticipant(participantDoc.id, participantDoc.data() as FirestoreParticipant));
}

async function getPrivateStateByPlayer(db: Firestore, roomId: string) {
  const snapshot = await getDocs(collection(db, 'rooms', roomId, 'privateStates'));
  return Object.fromEntries(snapshot.docs.map((privateDoc) => [privateDoc.id, unpackState(privateDoc.data().state)]));
}

async function createUniqueCode(db: Firestore) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateRoomCode();
    const codeSnapshot = await getDoc(doc(db, 'roomCodes', code));
    if (!codeSnapshot.exists()) return code;
  }
  throw new Error('Nao foi possivel gerar um codigo de sala.');
}

export function createFirestoreRoomService(db: Firestore, getAnonymousIdentity: () => Promise<OnlineIdentity> = defaultIdentity, presence?: RoomPresenceService): OnlineRoomService {
  /** Last known live connections of the room being watched. */
  let live: Record<string, LivePresence> = {};

  async function createRoom(playerName: string) {
    const identity = await getAnonymousIdentity();
    const cleanName = cleanPlayerName(playerName);
    if (!cleanName) throw new Error('Informe seu nome para criar uma sala.');
    const roomRef = doc(collection(db, 'rooms'));
    const code = await createUniqueCode(db);

    await runTransaction(db, async (transaction) => {
      const codeRef = doc(db, 'roomCodes', code);
      const codeSnapshot = await transaction.get(codeRef);
      if (codeSnapshot.exists()) throw new Error('Codigo em uso. Tente novamente.');
      transaction.set(roomRef, {
        code,
        hostUid: identity.uid,
        status: 'waiting',
        selectedGameId: 'nota',
        maxParticipants: DEFAULT_MAX_ONLINE_PARTICIPANTS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
      transaction.set(codeRef, {
        roomId: roomRef.id,
        status: 'waiting',
        createdAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
      transaction.set(doc(db, 'rooms', roomRef.id, 'participants', identity.uid), {
        name: cleanName,
        isHost: true,
        status: 'online',
        joinedAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
    });

    await saveLastOnlineSession({ roomId: roomRef.id, code, uid: identity.uid, playerName: cleanName });
    return { roomId: roomRef.id, code, uid: identity.uid };
  }

  async function joinRoom(codeInput: string, playerName: string) {
    const identity = await getAnonymousIdentity();
    const cleanName = cleanPlayerName(playerName);
    const code = normalizeRoomCode(codeInput);
    if (!cleanName) return { ok: false as const, code: 'invalid-action' as const, message: 'Informe seu nome para entrar.' };

    const codeSnapshot = await getDoc(doc(db, 'roomCodes', code));
    if (!codeSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada. Confira o codigo.' };
    const roomId = codeSnapshot.data().roomId as string;
    if (codeSnapshot.data().status === 'ended') return { ok: false as const, code: 'ended' as const, message: 'Esta sala ja foi encerrada.' };

    const result = await runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      const room = roomSnapshot.exists() ? mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom) : undefined;
      const participants = await getRoomParticipants(db, roomId);
      const permission = canJoinRoom(room, participants, identity.uid, cleanName);
      if (!permission.ok) return permission;

      const existingParticipant = participants.find((participant) => participant.uid === identity.uid);
      transaction.set(
        doc(db, 'rooms', roomId, 'participants', identity.uid),
        {
          name: cleanName,
          isHost: existingParticipant?.isHost ?? false,
          status: 'online',
          // Rejoining keeps the original joinedAt (rules don't let it change).
          ...(existingParticipant ? {} : { joinedAt: serverTimestamp() }),
          lastSeenAt: serverTimestamp(),
          expiresAt: roomExpiry(),
        },
        { merge: true }
      );
      // No room update here: rules check "is a participant" on the room before this write lands.
      return { ok: true as const };
    }).catch((error: unknown) => {
      // Outsiders can't read a room once a match started.
      if ((error as { code?: string })?.code === 'permission-denied') {
        return { ok: false as const, code: 'already-started' as const, message: 'A partida ja comecou. Peca para o anfitriao voltar ao lobby e tente de novo.' };
      }
      throw error;
    });

    if (!result.ok) return result;
    await saveLastOnlineSession({ roomId, code, uid: identity.uid, playerName: cleanName });
    return { roomId, code, uid: identity.uid };
  }

  async function reconnect(roomId: string, playerName: string) {
    const identity = await getAnonymousIdentity();
    const roomSnapshot = await getDoc(doc(db, 'rooms', roomId));
    if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
    await setDoc(
      doc(db, 'rooms', roomId, 'participants', identity.uid),
      {
        name: cleanPlayerName(playerName),
        status: 'online',
        lastSeenAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      },
      { merge: true }
    );
    return { ok: true as const };
  }

  async function leaveRoom(roomId: string) {
    const identity = await getAnonymousIdentity();
    await runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return;
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      const participants = await getRoomParticipants(db, roomId);
      const nextHostUid = room.hostUid === identity.uid ? chooseNextHost(participants, identity.uid) : room.hostUid;
      transaction.set(doc(db, 'rooms', roomId, 'participants', identity.uid), { status: 'left', isHost: false, lastSeenAt: serverTimestamp(), expiresAt: roomExpiry() }, { merge: true });
      if (!nextHostUid) {
        transaction.update(roomRef, { status: 'ended', endedAt: serverTimestamp(), updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      } else if (nextHostUid !== room.hostUid) {
        transaction.update(roomRef, { hostUid: nextHostUid, updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
        transaction.set(doc(db, 'rooms', roomId, 'participants', nextHostUid), { isHost: true, lastSeenAt: serverTimestamp(), expiresAt: roomExpiry() }, { merge: true });
      }
    });
    await clearLastOnlineSession();
  }

  async function endRoom(roomId: string) {
    const identity = await getAnonymousIdentity();
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      if (room.hostUid !== identity.uid) return { ok: false as const, code: 'not-host' as const, message: 'Somente o anfitriao pode encerrar.' };
      transaction.update(roomRef, { status: 'ended', endedAt: serverTimestamp(), updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      transaction.set(doc(db, 'roomCodes', room.code), { status: 'ended', updatedAt: serverTimestamp(), expiresAt: roomExpiry() }, { merge: true });
      return { ok: true as const };
    });
  }

  async function selectGame(roomId: string, gameId: OnlineGameId) {
    const identity = await getAnonymousIdentity();
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      if (room.hostUid !== identity.uid) return { ok: false as const, code: 'not-host' as const, message: 'Somente o anfitriao escolhe o jogo.' };
      if (room.status !== 'waiting' && room.status !== 'lobby' && room.status !== 'configuring') return { ok: false as const, code: 'already-started' as const, message: 'A partida ja comecou.' };
      transaction.update(roomRef, { selectedGameId: normalizeGameId(gameId), status: 'lobby', updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      return { ok: true as const };
    });
  }

  async function startGame(roomId: string, gameId: OnlineGameId, config?: unknown) {
    const identity = await getAnonymousIdentity();
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      const participants = await getRoomParticipants(db, roomId);
      const normalizedGameId = normalizeGameId(gameId);
      const permission = canStartGame(room, participants, identity.uid, normalizedGameId);
      if (!permission.ok) return permission;

      const adapter = getOnlineGameAdapter(normalizedGameId);
      const adapterPermission = adapter.validateStart(participants, config);
      if (!adapterPermission.ok) return adapterPermission;
      const initial = adapter.createInitialState(config, participants, identity.uid);
      const gameState: OnlineGameEnvelope = {
        gameId: normalizedGameId,
        protocolVersion: adapter.protocolVersion,
        phase: 'playing',
        sequence: 0,
        processedActionIds: [],
        publicState: initial.publicState,
      };

      transaction.update(roomRef, {
        status: 'playing',
        selectedGameId: normalizedGameId,
        gameState: packGameState(gameState),
        gameConfig: config ?? null,
        match: null,
        updatedAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
      Object.entries(initial.privateStateByPlayer ?? {}).forEach(([uid, state]) => {
        transaction.set(doc(db, 'rooms', roomId, 'privateStates', uid), { state: packState(state), updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      });
      return { ok: true as const };
    });
  }

  async function sendGameAction(roomId: string, action: OnlineGameAction) {
    const identity = await getAnonymousIdentity();
    if (identity.uid !== action.uid) return { ok: false as const, code: 'invalid-action' as const, message: 'Comando invalido para este jogador.' };

    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      if (room.status !== 'playing' || !room.gameState) return { ok: false as const, code: 'invalid-state' as const, message: 'A partida online nao esta ativa.' };
      if (action.expectedSequence !== undefined && action.expectedSequence !== room.gameState.sequence) {
        return { ok: false as const, code: 'invalid-state' as const, message: 'O estado mudou. Atualize a tela e tente novamente.' };
      }

      const actionRef = doc(db, 'rooms', roomId, 'actions', action.id);
      const actionSnapshot = await transaction.get(actionRef);
      if (actionSnapshot.exists()) return { ok: true as const };

      const participants = await getRoomParticipants(db, roomId);
      const actor = participants.find((participant) => participant.uid === identity.uid && participant.status !== 'left');
      if (!actor) return { ok: false as const, code: 'not-participant' as const, message: 'Voce nao esta nesta sala.' };
      const adapter = getOnlineGameAdapter(normalizeGameId(room.gameState.gameId));
      if (adapter.protocolVersion !== room.gameState.protocolVersion) {
        return { ok: false as const, code: 'incompatible-version' as const, message: 'Atualize o aplicativo para continuar esta partida.' };
      }

      const privateStateByPlayer = await getPrivateStateByPlayer(db, roomId);
      const result = adapter.applyAction(room.gameState, action, actor, { hostUid: room.hostUid, players: participants, privateStateByPlayer });
      if (!result.ok) return result;
      const finished = adapter.isGameFinished(result.nextState);
      transaction.update(roomRef, {
        gameState: packGameState(result.nextState),
        status: finished ? 'finished' : 'playing',
        updatedAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
      Object.entries(result.privateStateByPlayer ?? {}).forEach(([uid, state]) => {
        transaction.set(doc(db, 'rooms', roomId, 'privateStates', uid), { state: packState(state), updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      });
      transaction.set(actionRef, { uid: action.uid, type: action.type, sequence: result.nextState.sequence, createdAt: serverTimestamp(), expiresAt: roomExpiry() });
      return { ok: true as const };
    });
  }

  function watchRoom(roomId: string, callback: (snapshot?: OnlineRoomSnapshot) => void) {
    let latestRoom: OnlineRoom | undefined;
    let latestParticipants: OnlineParticipant[] = [];
    const emit = () => {
      if (latestRoom) callback({ room: latestRoom, participants: withLivePresence(latestParticipants, live) });
    };

    const roomUnsubscribe = onSnapshot(doc(db, 'rooms', roomId), (roomSnapshot) => {
      if (!roomSnapshot.exists()) {
        callback(undefined);
        return;
      }
      latestRoom = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      emit();
    });

    const participantsQuery = query(collection(db, 'rooms', roomId, 'participants'), where('status', '!=', 'left'));
    const participantsUnsubscribe = onSnapshot(participantsQuery, (participantsSnapshot) => {
      latestParticipants = participantsSnapshot.docs.map((participantDoc) => mapParticipant(participantDoc.id, participantDoc.data() as FirestoreParticipant));
      emit();
    });

    if (!presence) return createCompositeUnsubscribe([roomUnsubscribe, participantsUnsubscribe]);

    live = {};
    const tracker = createPresenceTracker((next) => {
      live = next;
      emit();
    });
    const presenceUnsubscribe = presence.watch(roomId, tracker.update, tracker.reset);
    return createCompositeUnsubscribe([roomUnsubscribe, participantsUnsubscribe, presenceUnsubscribe, tracker.dispose]);
  }

  function watchPrivateState(roomId: string, uid: string, callback: (state?: unknown) => void) {
    return onSnapshot(doc(db, 'rooms', roomId, 'privateStates', uid), (privateSnapshot) => {
      callback(privateSnapshot.exists() ? unpackState(privateSnapshot.data().state) : undefined);
    });
  }

  function joinPresence(roomId: string, uid: string) {
    return presence?.join(roomId, uid) ?? (() => undefined);
  }

  async function heartbeat(roomId: string) {
    const identity = await getAnonymousIdentity();
    await updateDoc(doc(db, 'rooms', roomId, 'participants', identity.uid), {
      status: 'online',
      lastSeenAt: serverTimestamp(),
      expiresAt: roomExpiry(),
    });
  }

  async function markAway(roomId: string) {
    const identity = await getAnonymousIdentity();
    await updateDoc(doc(db, 'rooms', roomId, 'participants', identity.uid), {
      status: 'offline',
      lastSeenAt: serverTimestamp(),
      expiresAt: roomExpiry(),
    });
  }

  async function startMatch(roomId: string, gameId: OnlineGameId) {
    const identity = await getAnonymousIdentity();
    const participants = await getRoomParticipants(db, roomId);
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      const normalizedGameId = normalizeGameId(gameId);
      if (!isEngineOnlineGame(normalizedGameId)) return { ok: false as const, code: 'invalid-action' as const, message: 'Este jogo usa o modo online antigo.' };
      const permission = canStartGame(room, participants, identity.uid, normalizedGameId);
      if (!permission.ok) return permission;
      transaction.update(roomRef, {
        status: 'playing',
        selectedGameId: normalizedGameId,
        match: emptyMatch(normalizedGameId),
        gameState: null,
        gameConfig: null,
        updatedAt: serverTimestamp(),
        expiresAt: roomExpiry(),
      });
      return { ok: true as const };
    });
  }

  /** Refused parallel actions, redone one at a time so they keep the order of the taps. */
  let redoQueue: Promise<unknown> = Promise.resolve();

  function redoParallel(roomId: string, uid: string, mutation: MatchMutation): Promise<OnlineCommandResult> {
    const redo = redoQueue.then(async () => {
      for (let attempt = 0; attempt < REDO_ATTEMPTS; attempt += 1) {
        try {
          return await redoOnce(roomId, uid, mutation);
        } catch (error) {
          // Somebody got in between reading and writing: wait a little (not the same on every phone) and redo.
          if ((error as { code?: string })?.code !== 'permission-denied') break;
          await new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 120 * (attempt + 1)));
        }
      }
      return { ok: false as const, code: 'invalid-state' as const, message: 'Sem conexão. Tente de novo.' };
    });
    redoQueue = redo;
    return redo;
  }

  function redoOnce(roomId: string, uid: string, mutation: MatchMutation): Promise<OnlineCommandResult> {
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      const match = normalizeMatch(room.match, normalizeGameId(String(room.selectedGameId)));
      if (room.status !== 'playing' || !match) return { ok: false as const, code: 'invalid-state' as const, message: 'A partida online nao esta ativa.' };
      const result = applyMutation(match, uid, null, mutation);
      if (result.status === 'committed') {
        transaction.update(roomRef, { ...matchFieldUpdates(match, result.match), updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      }
      return { ok: true as const };
    });
  }

  /**
   * Applies a change on top of the match this phone already holds (the room is being watched, so
   * it's in the local cache, my own unconfirmed changes included) and writes it straight away.
   * The screen updates at once; the server only accepts it if `match.seq` goes up by exactly one
   * (firestore.rules), so when two phones tap together one wins and the other's change is undone
   * by the SDK. Resolves as soon as the change is applied locally; `confirmed` settles with the server.
   * Parallel actions (`seenSeq` null) stay valid when somebody else was faster, so a refused one is
   * applied again on the newest match instead of being dropped.
   */
  async function mutateMatch(roomId: string, seenSeq: number | null, mutation: MatchMutation): Promise<MatchWriteResult> {
    const identity = await getAnonymousIdentity();
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnapshot = await getDocFromCache(roomRef).catch(() => getDoc(roomRef));
    if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
    const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
    const match = normalizeMatch(room.match, normalizeGameId(String(room.selectedGameId)));
    if (room.status !== 'playing' || !match) return { ok: false as const, code: 'invalid-state' as const, message: 'A partida online nao esta ativa.' };
    const result = applyMutation(match, identity.uid, seenSeq, mutation);
    if (result.status === 'unchanged' && seenSeq === null) {
      // This phone may be a step behind (my previous tap was refused and is being redone): ask the server.
      return { ok: true as const, confirmed: redoParallel(roomId, identity.uid, mutation) };
    }
    if (result.status !== 'committed') {
      return result.status === 'stale' ? { ok: false as const, code: 'stale' as const, message: 'Outra pessoa foi mais rapida.' } : { ok: true as const };
    }
    const confirmed = updateDoc(roomRef, { ...matchFieldUpdates(match, result.match), updatedAt: serverTimestamp(), expiresAt: roomExpiry() }).then(
      () => ({ ok: true as const }),
      (error: unknown) =>
        // Refused by the rules: someone else changed the match first. The SDK already undid my change.
        (error as { code?: string })?.code === 'permission-denied'
          ? seenSeq === null
            ? redoParallel(roomId, identity.uid, mutation)
            : { ok: false as const, code: 'stale' as const, message: 'Outra pessoa foi mais rapida.' }
          : { ok: false as const, code: 'invalid-state' as const, message: 'Sem conexão. Tente de novo.' }
    );
    return { ok: true as const, confirmed };
  }

  async function backToLobby(roomId: string) {
    const identity = await getAnonymousIdentity();
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return { ok: false as const, code: 'not-found' as const, message: 'Sala nao encontrada.' };
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      if (room.hostUid !== identity.uid) return { ok: false as const, code: 'not-host' as const, message: 'Somente o anfitriao pode encerrar a partida.' };
      if (room.status === 'ended') return { ok: false as const, code: 'ended' as const, message: 'Esta sala ja foi encerrada.' };
      transaction.update(roomRef, { status: 'lobby', match: null, gameState: null, gameConfig: null, updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      return { ok: true as const };
    });
  }

  async function claimHostIfNeeded(roomId: string) {
    const identity = await getAnonymousIdentity();
    const participants = withLivePresence(await getRoomParticipants(db, roomId), live);
    return runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnapshot = await transaction.get(roomRef);
      if (!roomSnapshot.exists()) return false;
      const room = mapRoom(roomSnapshot.id, roomSnapshot.data() as FirestoreRoom);
      if (room.status === 'ended' || room.hostUid === identity.uid) return false;
      if (nextHostCandidate(participants, room.hostUid, Date.now()) !== identity.uid) return false;
      transaction.update(roomRef, { hostUid: identity.uid, updatedAt: serverTimestamp(), expiresAt: roomExpiry() });
      transaction.set(doc(db, 'rooms', roomId, 'participants', identity.uid), { isHost: true, lastSeenAt: serverTimestamp(), expiresAt: roomExpiry() }, { merge: true });
      return true;
    });
  }

  return {
    markAway,
    startMatch,
    mutateMatch,
    backToLobby,
    claimHostIfNeeded,
    createRoom,
    joinRoom,
    reconnect,
    leaveRoom,
    endRoom,
    selectGame,
    startGame,
    sendGameAction,
    watchRoom,
    watchPrivateState,
    heartbeat,
    joinPresence,
    hasLivePresence: Boolean(presence),
  };
}
