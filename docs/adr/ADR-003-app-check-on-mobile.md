# ADR-003: App Check on mobile

- **Status:** Open
- **Date:** 13 December 2026

## Context
As far as we know, the Firebase JS SDK's built-in App Check providers target browsers (reCAPTCHA). Native attestation (App Attest on iOS, Play Integrity on Android) probably needs `@react-native-firebase/app-check` or a custom provider. This has not been verified.

## Options
1. `@react-native-firebase/app-check` alongside the JS SDK (mixes SDKs; check compatibility).
2. A custom App Check provider that obtains native attestation tokens.
3. No App Check for the beta: Auth on every callable, per-uid rate limits and server-side quotas.

## Interim position (in force)
- Every callable requires Firebase Auth and enforces per-uid rate limits server-side (`importHiscores`: 10 per 10 minutes).
- App Check enforcement is the `ENFORCE_APP_CHECK` boolean param (default `false`), passed to `enforceAppCheck` on each callable, so it can be switched on per project without code changes.
- Docs and UI never claim App Check protection until it is actually enforced.

## Verification
- [x] Functions v2 `enforceAppCheck` accepts `boolean | Expression<boolean>` (firebase-functions 7.4 typings), so a `defineBoolean` param works.
- [ ] Current Firebase docs on App Check providers for the JS SDK in React Native.
