import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth, type Persistence, type User } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

export type FirebaseClient = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  /** Realtime Database, used only for live presence. Undefined until EXPO_PUBLIC_FIREBASE_DATABASE_URL is set. */
  presenceDb?: Database;
};

export type OnlineIdentity = {
  uid: string;
  isAnonymous: boolean;
};

function readFirebaseConfig() {
  return {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

export function isFirebaseConfigured() {
  const config = readFirebaseConfig();
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}

type ReactNativeAuth = { getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence };

/**
 * On phones, keep the anonymous sign-in between app launches (otherwise every launch creates a new
 * anonymous user). Only the React Native build of Firebase Auth has getReactNativePersistence;
 * the web build falls back to getAuth, which already remembers the user.
 */
function createAuth(app: FirebaseApp): Auth {
  const getReactNativePersistence = (firebaseAuth as unknown as ReactNativeAuth).getReactNativePersistence;
  if (typeof getReactNativePersistence !== 'function') return getAuth(app);
  try {
    return firebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app);
  }
}

export function getFirebaseClient(): FirebaseClient {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase não configurado. Defina as variáveis EXPO_PUBLIC_FIREBASE_* no ambiente EAS/local.');
  }

  const config = readFirebaseConfig();
  const fresh = getApps().length === 0;
  const app = fresh ? initializeApp(config) : getApps()[0];
  const auth = fresh ? createAuth(app) : getAuth(app);
  const db = getFirestore(app);
  // Development only: EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 points the app at the local Firebase emulators.
  const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
  if (fresh && emulatorHost) {
    connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  const databaseUrl = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL;
  let presenceDb: Database | undefined;
  if (databaseUrl) {
    // A mistyped address must not take the whole online mode down: presence falls back to the heartbeat.
    try {
      presenceDb = getDatabase(app, databaseUrl);
      if (fresh && emulatorHost) connectDatabaseEmulator(presenceDb, emulatorHost, 9000);
    } catch {
      presenceDb = undefined;
    }
  }
  return { app, auth, db, presenceDb };
}

export async function getAnonymousIdentity(): Promise<OnlineIdentity> {
  const { auth } = getFirebaseClient();
  const user: User = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return {
    uid: user.uid,
    isAnonymous: user.isAnonymous,
  };
}
