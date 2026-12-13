import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import {
  emulatorHost,
  firebaseConfig,
  functionsRegion,
  useFirebaseEmulators,
} from '@/constants/config';

interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
}

let services: FirebaseServices | null = null;

function create(): FirebaseServices {
  const isFirstInit = getApps().length === 0;
  const app = isFirstInit ? initializeApp(firebaseConfig) : getApp();
  // React Native persistence keeps users signed in across launches (ADR-002).
  const auth = isFirstInit
    ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
    : getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, functionsRegion);

  if (useFirebaseEmulators && isFirstInit) {
    const host = emulatorHost();
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
  }
  return { app, auth, db, functions };
}

/** Lazily initialised Firebase services. Only services/ modules should call this. */
export function firebase(): FirebaseServices {
  services ??= create();
  return services;
}
