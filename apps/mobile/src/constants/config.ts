import Constants from 'expo-constants';
import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_FIREBASE_API_KEY: z.string().min(1),
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().min(1),
  EXPO_PUBLIC_FIREBASE_APP_ID: z.string().min(1),
  EXPO_PUBLIC_USE_FIREBASE_EMULATORS: z.enum(['true', 'false']).default('false'),
  EXPO_PUBLIC_FUNCTIONS_REGION: z.string().min(1).default('europe-west2'),
  EXPO_PUBLIC_EMULATOR_HOST: z.string().optional(),
});

// Expo inlines EXPO_PUBLIC_* only when accessed as literal `process.env.NAME` expressions.
const env = envSchema.parse({
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  EXPO_PUBLIC_USE_FIREBASE_EMULATORS: process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS,
  EXPO_PUBLIC_FUNCTIONS_REGION: process.env.EXPO_PUBLIC_FUNCTIONS_REGION,
  EXPO_PUBLIC_EMULATOR_HOST: process.env.EXPO_PUBLIC_EMULATOR_HOST,
});

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  ...(env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET && {
    storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  }),
  messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const useFirebaseEmulators = env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
export const functionsRegion = env.EXPO_PUBLIC_FUNCTIONS_REGION;

/** Dev machine host for emulators: explicit override, else the Metro host the app loaded from. */
export function emulatorHost(): string {
  if (env.EXPO_PUBLIC_EMULATOR_HOST) return env.EXPO_PUBLIC_EMULATOR_HOST;
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri?.split(':')[0] ?? 'localhost';
}

/** Hiscores data older than this is labelled stale. */
export const HISCORES_STALE_AFTER_MS = 24 * 60 * 60 * 1000;
