# ADR-003: App Check on mobile

- **Status:** Open
- **Date:** 13 December 2026

## Context
As far as we know, the Firebase JS SDK's built-in App Check providers target browsers (reCAPTCHA). Native attestation (App Attest on iOS, Play Integrity on Android) probably needs `@react-native-firebase/app-check` or a custom provider. This has not been verified.

## Options
1. `@react-native-firebase/app-check` alongside the JS SDK (mixes SDKs; check compatibility).
2. A custom App Check provider that obtains native attestation tokens.
3. No App Check for the beta: Auth on every callable, per-uid rate limits and server-side quotas.

## Interim position (until resolved)
- Every callable requires Firebase Auth and enforces per-uid rate limits and quotas server-side.
- App Check enforcement is read from config (`ENFORCE_APP_CHECK`, default `false`) so it can be switched on without code changes.
- Docs and UI never claim App Check protection until it is actually enforced.

## Verification still needed
- [ ] Current Firebase docs on App Check providers for the JS SDK in React Native.
- [ ] Whether Functions v2 `enforceAppCheck` accepts a parameterised value or needs a boolean resolved at deploy time.
