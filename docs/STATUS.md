# RuneDex — Status

_Last updated: 13 December 2026_

## Current phase

**Phase 1 — foundations and public-data MVP** (SPEC §17). Phase 0 permission requests should run in parallel; none have been sent yet (see `docs/policy-review.md`).

## SPEC §18 first implementation task

| # | Step | Status |
|---|---|---|
| 1 | Monorepo skeleton, STATUS, `.env.example`, npm scripts | **Done** |
| 2 | ADR-001 to ADR-005 as Proposed | **Done** (`docs/adr/`) |
| 3 | `packages/contracts` shared schemas | **Started**: protocol versions and `accountHash` (Java long as decimal string). Telemetry, character, Hiscores result and provider metadata still to do |
| 4 | Emulator config, deny-by-default rules, isolation tests, fixtures | **Done (baseline)**: owner-read-only rules, no client writes, 10 rules tests. Rules will widen per slice |
| 5 | Hiscores adapter with fixtures | Not started. `packages/providers` has only the User-Agent builder |
| 6 | `importHiscores` callable | Not started. Functions has global options only (region, timeout, max instances, concurrency) |
| 7 | Expo shell: sign-in, RSN entry, skills screen | **Shell only**: Expo Router with five tabs (Home, Character, Dex, Progress, Companion), theme tokens, honest empty states. No Firebase, auth or data yet |
| 8 | RuneLite Stage 1 local spike | Not started (`integrations/runelite/README.md`) |
| 9 | Setup docs and report | **Done** for scaffolding (`README.md`) |

## Verified toolchain (13 December 2026)

Versions were taken from the npm registry and from `create-expo-app`, not assumed.

| Tool | Version | Note |
|---|---|---|
| Node.js | 22.14 (local) | Vitest 5 needs ≥ 22.12. Functions runtime set to Node 22 |
| Expo SDK | 58 (`expo ~58.1.3`, RN 0.88.2, React 19.3.0) | `npx expo install --check` and `expo-doctor` (20/20) pass |
| TypeScript | ~6.0.3 | Not 7.x: typescript-eslint 8.75 supports `<6.1.0`, and Expo SDK 58 pins ~6.0.3 |
| ESLint | 9.39 | Not 10.x: `eslint-config-expo` depends on `eslint-plugin-react`/`-import`, which do not yet support ESLint 10 |
| Zod | 4.x | Refinements still run after a failed check; guard before parsing (see `accountHash.ts`) |
| Vitest | 5.1 | Packages, functions and rules tests |
| Jest / jest-expo | 30 / 58 | Mobile; jest-expo 58 requires Jest 30. RNTL 14 (`render` is awaited) |
| firebase-functions / firebase-admin | 7.4 / 14.6 | |
| firebase-tools | 15.39 | Warns that Java < 25 will be dropped in v16; local JDK is 21 |

## Decisions and assumptions made during scaffolding

- **Single React copy.** npm hoisted React 19.3.1 beside the app's 19.3.0. Expo documents duplicate React as a runtime error in monorepos, so the root `package.json` pins `react` and `react-dom` to 19.3.0 with `overrides`. Update these when upgrading the Expo SDK.
- **Workspace packages ship TypeScript source** (`exports` points at `src/index.ts`). Metro, Vitest and `tsc` (Bundler resolution) consume it directly with no build step.
- **Functions are bundled with esbuild** (`functions/build.mjs`) so `@runedex/*` code is inlined. Cloud Build cannot install npm workspace packages, so they are `devDependencies` of `functions`. Not yet tested with a real deploy.
- **Firebase config lives at the repo root** (`firebase.json`) because the CLI resolves `functions.source` relative to it; rules and indexes live in `firebase/`.
- **Emulators use `demo-runedex`**, a demo project ID that cannot reach real services. There is no `.firebaserc` yet.
- **Bundle IDs** `dev.robkinson94.runedex` (iOS and Android), following Rob's convention. Not registered anywhere.
- **Template assets are placeholders.** The icon, splash and adaptive icon images are Expo's defaults and must be replaced with original RuneDex art before any build is distributed.
- **System fonts for now.** No type pairing chosen yet; the type scale (1.25 ratio, 16pt base) is in `apps/mobile/src/theme/tokens.ts`.
- **Lint guards conventions.** Dynamic imports are an error everywhere; hex colour literals are an error in mobile code outside `src/theme`.
- `npm install` reports 18 audit advisories (17 moderate, 1 high) in transitive dependencies. Not yet triaged; `npm audit fix --force` would make breaking changes.

## Blockers and items needing Rob

- **Firebase projects** (dev, staging, prod) do not exist yet. Functions need the Blaze plan, which means billing: needs Rob's approval.
- **EAS**: `eas init` has not been run (needs Rob's Expo account). `eas.json` defines development, preview and production profiles only.
- **Phase 0 questions** (SPEC §3) have not been sent.
- **Java 25** recommended for future firebase-tools releases.

## Next steps

1. ADR-005: check whether `index_lite.json` exists and is stable; capture synthetic fixtures for ranked, unranked, 404 and malformed responses.
2. `packages/contracts`: telemetry (discriminated by `kind`), character, Hiscores result, provider metadata.
3. `packages/providers`: Hiscores adapter with timeout, backoff with jitter, circuit breaker and fixture tests.
4. `importHiscores` callable: Auth required, per-uid rate limit, config-driven App Check flag; emulator tests.
5. Mobile: Firebase JS SDK with React Native Auth persistence (verify the current API for ADR-002), sign-in, RSN entry, skills screen with source, timestamp and stale states.
6. RuneLite Stage 1 spike from the official template.

## Commands run for the scaffolding slice (13 December 2026)

| Command | Result |
|---|---|
| `npm install` | OK |
| `npm run lint` | Pass (root and mobile) |
| `npm run typecheck` | Pass (firebase tests, contracts, domain, providers, functions, mobile) |
| `npm test` | Pass: contracts 18, domain 23, providers 2, mobile 1; functions has no tests yet |
| `npm run test:emulators` | Pass: 10 rules tests on the Firestore emulator |
| `npx expo install --check` | Dependencies are up to date |
| `npx expo-doctor` | 20/20 checks passed |
| `npx expo export --platform ios` | Bundles successfully (to a scratch directory, not the repo) |
