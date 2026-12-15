import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { OnlineRoomService } from '../online/firebase/roomService';
import { nextHostCandidate } from '../online/match/sync';
import type { OnlineRoomSnapshot } from '../online/types';

const HEARTBEAT_MS = 15_000;

/**
 * Keeps me "online" in the room: heartbeat every 15 s, "away" when the app goes to the background,
 * and takes over as host when the host has been gone for a while (so the room never gets stuck).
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
    const timer = setInterval(beat, HEARTBEAT_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') beat();
      else if (next === 'background') void service.markAway(roomId).catch(() => undefined);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [roomId, service, uid]);
}
