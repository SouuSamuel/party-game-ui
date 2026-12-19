import { getFirebaseClient } from '../../config/firebase';
import { createRoomPresenceService } from './presenceService';
import { createFirestoreRoomService } from './roomService';

export function getOnlineRoomService() {
  const { db, presenceDb } = getFirebaseClient();
  return createFirestoreRoomService(db, undefined, presenceDb ? createRoomPresenceService(presenceDb) : undefined);
}
