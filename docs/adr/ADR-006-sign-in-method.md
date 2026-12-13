# ADR-006: Sign-in method for Phase 1

- **Status:** Accepted
- **Date:** 13 December 2026

## Context
The SPEC requires sign-in before onboarding but does not name a method. Sign in with Apple and Google need native modules and a development build. Apple's guidelines require Sign in with Apple if another third-party social login is offered on iOS.

## Decision (proposed)
Phase 1 uses **Firebase Auth email and password** (with password reset) through the JS SDK. It needs no native modules, so it works in Expo Go and internal builds, and it never involves Jagex credentials.

Sign in with Apple and Google are added together later, in a development build, before any public release.

## Consequences
- Email/Password must be enabled in the Firebase console for each project.
- Enabling Auth through the Admin API would upgrade the project to Identity Platform, which changes billing and cannot be undone. That has not been done.

## Verification
- [x] Rob confirmed email and password for the beta (13 December 2026).
- [x] Email/Password enabled on `runedex-4ac63` (standard Firebase Auth, not Identity Platform).
- [x] Google and Apple providers enabled in the console; not implemented in the app yet.
