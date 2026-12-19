import { onDisconnect, onValue, push, ref, remove, serverTimestamp, set, type Database } from 'firebase/database';
import type { Unsubscribe } from '../listeners';

/**
 * presence/{roomId}/{uid}/{connectionId}: one entry per open connection. The Realtime Database
 * server deletes the entry by itself when the connection drops (app closed, phone without internet),
 * so nothing is left behind. One entry per connection keeps a fast reconnect from being erased by
 * the old connection's goodbye.
 */
export type RoomPresenceService = {
  join: (roomId: string, uid: string) => Unsubscribe;
  watch: (roomId: string, onConnected: (uids: string[]) => void, onError: () => void) => Unsubscribe;
};

export function createRoomPresenceService(db: Database): RoomPresenceService {
  function join(roomId: string, uid: string) {
    const mine = push(ref(db, `presence/${roomId}/${uid}`));
    let left = false;
    const stop = onValue(ref(db, '.info/connected'), (snapshot) => {
      if (snapshot.val() !== true) return;
      // The goodbye goes first, so the entry can never outlive the connection.
      onDisconnect(mine)
        .remove()
        .then(() => (left ? undefined : set(mine, serverTimestamp())))
        .catch(() => undefined);
    });
    return () => {
      left = true;
      stop();
      void remove(mine).catch(() => undefined);
    };
  }

  function watch(roomId: string, onConnected: (uids: string[]) => void, onError: () => void) {
    return onValue(ref(db, `presence/${roomId}`), (snapshot) => onConnected(Object.keys((snapshot.val() as Record<string, unknown> | null) ?? {})), onError);
  }

  return { join, watch };
}
