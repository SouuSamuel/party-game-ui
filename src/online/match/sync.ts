import type { GameModule } from '../../games/engine/types';
import type { GameId } from '../../games/types';
import type { BallotView } from '../secure/shared';

/**
 * Online match on the shared game engine.
 * The whole match lives in the room document (field `match`). Any phone in the room applies an
 * action with the game's pure rules inside a Firestore transaction, so there is no "server" and
 * nothing breaks when the host's phone sleeps. States are stored as JSON text: Firestore refuses
 * `undefined` values and nested arrays, which game states use freely.
 */
export type MatchCommit = { seq: number; uid: string };

export type OnlineMatch = {
  gameId: GameId;
  /** Identifies a match lifecycle, including a replay or return to configuration. */
  instanceId?: string;
  secure?: boolean;
  ballot?: BallotView;
  /** Grows by one on every change. */
  seq: number;
  /** Game state (JSON) or null while the host is choosing the settings. */
  stateJson: string | null;
  configJson: string | null;
  /** Who plays: player names, or group names in pairs mode (JSON string array). */
  unitsJson: string | null;
  /** Content already played in this room, so "play again" avoids repeats. */
  usedIds: string[];
  /** Small synced choices made before the match starts (e.g. which mode of a game). */
  choices: Record<string, string>;
  /** Last commits, to tell a double tap on another phone from my own quick taps. */
  recent: MatchCommit[];
};

export type MatchPatch = Partial<Pick<OnlineMatch, 'stateJson' | 'configJson' | 'unitsJson' | 'usedIds' | 'choices' | 'instanceId'>>;
export type MatchMutation = (match: OnlineMatch) => MatchPatch | null;

const RECENT_LIMIT = 12;
const USED_LIMIT = 400;

export function emptyMatch(gameId: GameId): OnlineMatch {
  return { gameId, instanceId: newMatchInstance(), seq: 0, stateJson: null, configJson: null, unitsJson: null, usedIds: [], choices: {}, recent: [] };
}

// An id for correlation, not a credential or security boundary.
function newMatchInstance() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function sameMatchInstance(expected: Pick<OnlineMatch, 'gameId' | 'instanceId' | 'seq'>, actual: OnlineMatch) {
  return expected.gameId === actual.gameId && expected.instanceId === actual.instanceId && actual.seq >= expected.seq;
}

/**
 * A change made while looking at version `seenSeq` is accepted only if nobody else changed the
 * match since. My own earlier changes don't count, so quick taps (+1, +1, +1) all go through,
 * while two phones pressing "Next" at the same time only advance once.
 */
export function canCommit(match: Pick<OnlineMatch, 'seq' | 'recent'>, seenSeq: number, uid: string) {
  if (seenSeq === match.seq) return true;
  if (seenSeq > match.seq) return false;
  const newer = match.recent.filter((entry) => entry.seq > seenSeq);
  if (newer.length !== match.seq - seenSeq) return false;
  return newer.every((entry) => entry.uid === uid);
}

export function commitPatch(match: OnlineMatch, uid: string, patch: MatchPatch): OnlineMatch {
  const seq = match.seq + 1;
  return { ...match, ...patch, seq, recent: [...match.recent, { seq, uid }].slice(-RECENT_LIMIT) };
}

/** True when two copies of the match hold the same game data (every change bumps seq or swaps the game). */
export function sameMatch(a: OnlineMatch, b: OnlineMatch) {
  return a.gameId === b.gameId && a.instanceId === b.instanceId && a.seq === b.seq && a.stateJson === b.stateJson && a.configJson === b.configJson && a.unitsJson === b.unitsJson && a.secure === b.secure && JSON.stringify(a.ballot) === JSON.stringify(b.ballot) && JSON.stringify(a.choices) === JSON.stringify(b.choices) && JSON.stringify(a.usedIds) === JSON.stringify(b.usedIds);
}

export function parseJson<T>(text: string | null | undefined): T | undefined {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

export function normalizeMatch(value: unknown, fallbackGameId: GameId): OnlineMatch | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Partial<OnlineMatch>;
  return {
    gameId: raw.gameId ?? fallbackGameId,
    ...(typeof raw.instanceId === 'string' ? { instanceId: raw.instanceId } : {}),
    ...(raw.secure === true ? { secure: true } : {}),
    ...(raw.ballot && typeof raw.ballot === 'object' ? { ballot: raw.ballot } : {}),
    seq: typeof raw.seq === 'number' ? raw.seq : 0,
    stateJson: typeof raw.stateJson === 'string' ? raw.stateJson : null,
    configJson: typeof raw.configJson === 'string' ? raw.configJson : null,
    unitsJson: typeof raw.unitsJson === 'string' ? raw.unitsJson : null,
    usedIds: Array.isArray(raw.usedIds) ? raw.usedIds.filter((id): id is string => typeof id === 'string') : [],
    choices: raw.choices && typeof raw.choices === 'object' ? { ...raw.choices } : {},
    recent: Array.isArray(raw.recent) ? raw.recent.filter((entry) => entry && typeof entry.seq === 'number' && typeof entry.uid === 'string') : [],
  };
}

function withUsed(match: OnlineMatch, ids: readonly string[]) {
  return [...match.usedIds, ...ids.filter((id) => !match.usedIds.includes(id))].slice(-USED_LIMIT);
}

export function startMutation<S, A, C>(module: GameModule<S, A, C>, config: C, units: readonly string[]): MatchMutation {
  return (match) => {
    if (match.stateJson !== null) return null;
    const state = module.createInitialState(config, units, { excludeContentIds: match.usedIds });
    return { stateJson: JSON.stringify(state), configJson: JSON.stringify(config ?? null), unitsJson: JSON.stringify(units) };
  };
}

export function dispatchMutation<S, A, C>(module: GameModule<S, A, C>, action: A): MatchMutation {
  return (match) => {
    const state = parseJson<S>(match.stateJson);
    if (state === undefined) return null;
    const next = module.applyAction(state, action);
    if (next === state) return null;
    return { stateJson: JSON.stringify(next) };
  };
}

export function playAgainMutation<S, A, C>(module: GameModule<S, A, C>): MatchMutation {
  const instanceId = newMatchInstance();
  return (match) => {
    const state = parseJson<S>(match.stateJson);
    const config = parseJson<C>(match.configJson);
    const units = parseJson<string[]>(match.unitsJson);
    if (state === undefined || config === undefined || !units) return null;
    const usedIds = withUsed(match, module.usedContentIds?.(state) ?? []);
    const next = module.createInitialState(config, units, { excludeContentIds: usedIds });
    return { stateJson: JSON.stringify(next), usedIds, instanceId };
  };
}

export function resetMutation<S, A, C>(module: GameModule<S, A, C>): MatchMutation {
  const instanceId = newMatchInstance();
  return (match) => {
    const state = parseJson<S>(match.stateJson);
    if (state === undefined) return null;
    return { stateJson: null, instanceId, usedIds: withUsed(match, module.usedContentIds?.(state) ?? []) };
  };
}

export function choiceMutation(key: string, value: string | undefined): MatchMutation {
  return (match) => {
    if (match.choices[key] === value) return null;
    const choices = { ...match.choices };
    if (value === undefined) delete choices[key];
    else choices[key] = value;
    return { choices };
  };
}

/** Runs a mutation the way the room service does inside its transaction. `seenSeq` null = parallel action, never stale. */
export function applyMutation(match: OnlineMatch, uid: string, seenSeq: number | null, mutation: MatchMutation): { status: 'committed'; match: OnlineMatch } | { status: 'stale' | 'unchanged' } {
  if (seenSeq !== null && !canCommit(match, seenSeq, uid)) return { status: 'stale' };
  const patch = mutation(match);
  if (!patch) return { status: 'unchanged' };
  return { status: 'committed', match: commitPatch(match, uid, patch) };
}

/** Players who count as present: online and connected now or, when that isn't known, seen in the last `windowMs`. */
export const PRESENCE_WINDOW_MS = 45_000;

export function isPresent(participant: { status: string; lastSeenAt: number; live?: 'on' | 'off' }, now: number, windowMs = PRESENCE_WINDOW_MS) {
  if (participant.status !== 'online') return false;
  if (participant.live) return participant.live === 'on';
  return now - participant.lastSeenAt <= windowMs;
}

/** The player who should take over as host when the host is gone: first to join among those present. */
export function nextHostCandidate<P extends { uid: string; status: string; lastSeenAt: number; joinedAt: number; live?: 'on' | 'off' }>(participants: readonly P[], hostUid: string, now: number) {
  const host = participants.find((participant) => participant.uid === hostUid);
  if (host && isPresent(host, now)) return undefined;
  const present = participants.filter((participant) => participant.uid !== hostUid && isPresent(participant, now));
  present.sort((a, b) => a.joinedAt - b.joinedAt || a.uid.localeCompare(b.uid));
  return present[0]?.uid;
}

/** Engine games that play online through this module (the older 5 games keep their own online mode). */
export const ENGINE_ONLINE_GAMES: readonly GameId[] = [
  'mais-provavel',
  'jogo-da-nota',
  'desafios',
  'ranking',
  'mega-resenha',
  'quem-sou-eu',
  'batalha',
  'mesma-onda',
  'duvido',
  'historia-maluca',
  'imagem-misteriosa',
  'complete-a-musica',
  'respostas-sem-perguntas',
  'monte-personagem',
  'monte-time',
];

export function isEngineOnlineGame(gameId: GameId) {
  return ENGINE_ONLINE_GAMES.includes(gameId);
}
