import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { OnlineRoomService } from '../online/firebase/roomService';
import { nextHostCandidate } from '../online/match/sync';
import type { OnlineRoomSnapshot } from '../online/types';

/**
 * Heartbeat interval. With live presence the connection itself says who dropped, so the heartbeat only
 * keeps the room alive and covers players on older versions: every 30 s halves its writes and reads.
 * Stays under PRESENCE_WINDOW_MS (45 s), which older versions use to judge who is present.
 */
export const HEARTBEAT_MS = 15_000;
export const LIVE_HEARTBEAT_MS = 30_000;

/**
 * Keeps me "online" in the room: live connection plus a heartbeat every 15-30 s, "away" when the app goes
 * to the background, and takes over as host when the host is gone (so the room never gets stuck).
 */
export function useRoomPresence(service: OnlineRoomService, roomId: string, uid: string, snapshot: OnlineRoomSnapshot | undefined) {
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  useEffect(() => {
    if (!roomId || !uid) return undefined;
    const beat = () => {
      void service.heartbeat(roomId).catch(() => undefined);
      const current = snapshotRef.current;
      if (current && current.room.status !== 'ended' && nextHostCandidate(current.participants, current.room.hostUid, Date.now()) === uid) {
        void service.claimHostIfNeeded(roomId).catch(() => undefined);
      }
    };
    beat();
    const timer = setInterval(beat, service.hasLivePresence ? LIVE_HEARTBEAT_MS : HEARTBEAT_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') beat();
      else if (next === 'background') void service.markAway(roomId).catch(() => undefined);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [roomId, service, uid]);

  useEffect(() => {
    if (!roomId || !uid) return undefined;
    return service.joinPresence(roomId, uid);
  }, [roomId, service, uid]);

  // The host's connection dropped: take over now instead of waiting for the next heartbeat.
  const hostUid = snapshot?.room.hostUid;
  const hostDropped = snapshot?.participants.some((participant) => participant.uid === hostUid && participant.live === 'off') ?? false;
  useEffect(() => {
    const current = snapshotRef.current;
    if (!hostDropped || !current || !uid || current.room.status === 'ended') return;
    if (nextHostCandidate(current.participants, current.room.hostUid, Date.now()) === uid) void service.claimHostIfNeeded(roomId).catch(() => undefined);
  }, [hostDropped, hostUid, roomId, service, uid]);
}
