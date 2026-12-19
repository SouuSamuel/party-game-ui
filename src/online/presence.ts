import type { OnlineParticipant } from './types';

/**
 * Live presence: Firebase Realtime Database tells us when a phone's connection opens or drops.
 * 'off' is only for someone we saw connected before, so players on an older version of the app
 * (which never connect there) keep being judged by the heartbeat.
 */
export type LivePresence = 'on' | 'off';

/** A quick drop (switching from Wi-Fi to mobile data) is not worth telling anyone about. */
export const PRESENCE_GRACE_MS = 5_000;

type Timer = ReturnType<typeof setTimeout>;

/** Turns "who is connected now" into 'on' / 'off' per player, waiting `graceMs` before saying someone dropped. */
export function createPresenceTracker(onChange: (live: Record<string, LivePresence>) => void, graceMs = PRESENCE_GRACE_MS) {
  let live: Record<string, LivePresence> = {};
  const leaving = new Map<string, Timer>();

  function set(uid: string, value: LivePresence) {
    if (live[uid] === value) return;
    live = { ...live, [uid]: value };
    onChange(live);
  }

  function clearTimers() {
    leaving.forEach((timer) => clearTimeout(timer));
    leaving.clear();
  }

  return {
    update(connected: readonly string[]) {
      for (const uid of connected) {
        clearTimeout(leaving.get(uid));
        leaving.delete(uid);
        set(uid, 'on');
      }
      for (const uid of Object.keys(live)) {
        if (live[uid] !== 'on' || connected.includes(uid) || leaving.has(uid)) continue;
        leaving.set(uid, setTimeout(() => {
          leaving.delete(uid);
          set(uid, 'off');
        }, graceMs));
      }
    },
    /** Presence stopped working (e.g. no permission): forget it all and go back to the heartbeat. */
    reset() {
      clearTimers();
      if (Object.keys(live).length === 0) return;
      live = {};
      onChange(live);
    },
    dispose: clearTimers,
  };
}

export function withLivePresence(participants: readonly OnlineParticipant[], live: Record<string, LivePresence>): OnlineParticipant[] {
  return participants.map((participant) => (live[participant.uid] ? { ...participant, live: live[participant.uid] } : participant));
}

type PresenceView = Pick<OnlineParticipant, 'uid' | 'name' | 'status' | 'live'>;

export type AwayReason = 'left-app' | 'dropped';

/** Why someone is away, or undefined when nothing says they are. */
export function awayReason(participant: Pick<PresenceView, 'status' | 'live'>): AwayReason | undefined {
  if (participant.status === 'left') return undefined;
  if (participant.live === 'off') return 'dropped';
  return participant.status === 'offline' ? 'left-app' : undefined;
}

/** What to tell the room when someone else drops or comes back. */
export function presenceNotice(before: readonly PresenceView[], after: readonly PresenceView[], myUid: string): string | undefined {
  const notices: string[] = [];
  for (const participant of after) {
    const previous = before.find((item) => item.uid === participant.uid);
    if (!previous || participant.uid === myUid || participant.status === 'left') continue;
    const was = awayReason(previous);
    const is = awayReason(participant);
    if (!was && is) notices.push(is === 'dropped' ? `${participant.name} caiu da sala.` : `${participant.name} saiu do app.`);
    if (was && !is) notices.push(`${participant.name} voltou.`);
  }
  return notices.length > 0 ? notices.join(' ') : undefined;
}
