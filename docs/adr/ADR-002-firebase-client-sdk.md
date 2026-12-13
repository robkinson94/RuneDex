# ADR-002: Firebase client SDK

- **Status:** Accepted
- **Date:** 13 December 2026

## Context
The mobile app needs Firebase Auth, Firestore listeners and callable Functions. The two options are the Firebase JS SDK and `@react-native-firebase`.

## Decision
Use the **Firebase JS SDK** (`firebase` 13.5) with React Native Auth persistence. It keeps one SDK across the app and matches Rob's other projects, and it works in Expo without custom native modules for these services.

Implementation: `apps/mobile/src/services/firebase.ts` calls `initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })` with `@react-native-async-storage/async-storage`.

## Verified (13 December 2026)
- `@firebase/auth` 1.13.12 ships a `react-native` export condition whose build exports `getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence`.
- Metro resolves that build: an unminified `expo export --platform ios` bundle contains the React Native persistence and no browser persistence.
- TypeScript does not see it, because `@firebase/auth` lists the `types` condition before `react-native`. `apps/mobile/src/types/firebase-auth-react-native.d.ts` declares the verified signature. Remove it when the published typings expose it.

## Consequences
- Native App Check attestation is probably not available through the JS SDK (see ADR-003).

## Verification still needed
- [ ] Firestore offline behaviour on a device (the app shows an offline banner when snapshots come from cache).
