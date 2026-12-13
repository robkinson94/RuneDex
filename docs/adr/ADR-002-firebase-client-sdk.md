# ADR-002: Firebase client SDK

- **Status:** Proposed
- **Date:** 13 December 2026

## Context
The mobile app needs Firebase Auth, Firestore listeners and callable Functions. The two options are the Firebase JS SDK and `@react-native-firebase`.

## Decision (proposed)
Use the **Firebase JS SDK** with React Native Auth persistence. It keeps one SDK across the app and matches Rob's other projects, and it works in Expo without custom native modules for these services.

## Consequences
- Native App Check attestation is probably not available through the JS SDK (see ADR-003).
- Auth persistence must use the SDK's supported React Native persistence mechanism.

## Verification still needed
- [ ] Confirm the current Firebase JS SDK (13.x at the time of writing) API for React Native Auth persistence and its storage dependency, against official docs, before implementing sign-in.
- [ ] Confirm Firestore offline behaviour in React Native with the JS SDK, which affects the offline and stale states.
