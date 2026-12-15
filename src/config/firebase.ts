import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

export type FirebaseClient = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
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

export function getFirebaseClient(): FirebaseClient {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase não configurado. Defina as variáveis EXPO_PUBLIC_FIREBASE_* no ambiente EAS/local.');
  }

  const config = readFirebaseConfig();
  const fresh = getApps().length === 0;
  const app = fresh ? initializeApp(config) : getApps()[0];
  const auth = getAuth(app);
  const db = getFirestore(app);
  // Development only: EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1 points the app at the local Firebase emulators.
  const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
  if (fresh && emulatorHost) {
    connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  return { app, auth, db };
}

export async function getAnonymousIdentity(): Promise<OnlineIdentity> {
  const { auth } = getFirebaseClient();
  const user: User = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return {
    uid: user.uid,
    isAnonymous: user.isAnonymous,
  };
}
