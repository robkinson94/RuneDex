# RuneDex — CLAUDE.md

RuneDex is a mobile-first second-screen companion for Old School RuneScape (OSRS): a living encyclopaedia of the player's character that helps them discover content, understand their account and plan progression. It never automates gameplay.

Read before changing code:
- `docs/SPEC.md` — full product and technical specification (what to build, data model, phases)
- `docs/STATUS.md` — current phase, what is done, blockers, next steps (keep it updated)
- `docs/adr/` — architecture decision records; check before re-deciding anything

**Current phase:** Phase 1 — foundations and public-data MVP (SPEC §17), with the Phase 0 permission requests running in parallel. Update this line when the phase changes.

## Hard rules (never break)
- Never automate gameplay: no clicks, inputs, menu changes, real-time combat instructions, tick-perfect prompts, or anything that reduces clicks compared with the official client.
- Never handle RuneScape/Jagex passwords, session tokens or credentials. Never read game memory outside supported RuneLite APIs. No anti-cheat evasion.
- Live/in-session recommendations stay behind a disabled-by-default feature flag. Default to reference information and retrospective coaching.
- Never claim official affiliation with Jagex, RuneLite or the OSRS Wiki. Use only original or licensed art; no copied Pokémon or OSRS artwork.
- Do not deploy to production, incur paid resources, publish apps or plugins, submit to the Plugin Hub, or enable billing without Rob's explicit approval.
- Never invent API fields, SDK versions, licence approvals or working integrations. Verify against current official docs and record assumptions in `docs/STATUS.md` or an ADR.
- No secrets in git. Provide `.env.example` with placeholders. Never log credentials, device tokens, account hashes or full inventory/bank/chat payloads.

## How to work
- Inspect the existing repo first; never overwrite user work.
- Build vertical slices with tests and explicit acceptance criteria. Do not scaffold every feature at once.
- Use mocks when credentials or approvals are unavailable and label them clearly. No fake "live" data in production code paths.
- After each slice, run lint, typecheck and the relevant tests. Report the commands actually run and their results; never claim tests passed if they were not run.
- Record decisions, blockers and next steps in `docs/STATUS.md`. Significant or hard-to-reverse choices get an ADR.
- Ask only when a material decision cannot safely be made; otherwise choose, record the assumption and continue.
- Stop and report any policy, licence or API blocker before anything is distributed.

## Stack
| Area | Choice |
|---|---|
| Mobile | Expo (EAS development, preview and production profiles), Expo Router, React Native, strict TypeScript |
| Client state | Zustand |
| Forms and validation | React Hook Form + Zod |
| Dates | date-fns |
| Firebase client | Firebase JS SDK with React Native Auth persistence (ADR-002). Not `@react-native-firebase` unless ADR-003 (App Check) concludes otherwise |
| Backend | Firebase Functions v2, Node.js, TypeScript, region `europe-west2` |
| Firebase services | Auth, Firestore, Secret Manager, Cloud Scheduler; separate dev/staging/prod projects |
| Notifications | Expo Notifications (FCM/APNs) |
| Payments | RevenueCat, feature-flagged off until licensing is cleared |
| AI | Gemini via a supported server-side SDK; model ID from config, never hard-coded |
| RuneLite plugin | Java, official RuneLite plugin template and tooling |
| Tooling | npm workspaces, committed lockfile, ESLint, Prettier, Vitest (packages, functions), Jest + React Native Testing Library (mobile) |

Use current, mutually compatible stable versions. Check Expo compatibility with `npx expo install --check`. Do not assume a particular Expo SDK version.

## Repository layout
```text
apps/mobile/             Expo Router app (routes in app/, feature code in src/)
functions/               Firebase Functions v2
packages/contracts/      Zod schemas, shared types, protocol versions
packages/domain/         Pure XP, gear, unlock and valuation calculations (no I/O)
packages/providers/      Server-side adapters: Hiscores, Wiki, GE prices, Wise Old Man
integrations/runelite/   Java plugin (local spike first, then sync plugin)
firebase/                Rules, indexes, emulator config, synthetic fixtures
docs/                    SPEC, STATUS, ADRs, API contracts, policy review, threat model
```

## Code conventions
- Keep UI, domain logic and infrastructure separate. `packages/domain` is pure: no Firebase, no network, no clock without injection.
- Validate every external input with Zod schemas from `packages/contracts`. Telemetry and API contracts are versioned there.
- Mobile: route files in `apps/mobile/app/` stay thin; feature code lives in `apps/mobile/src/` (`features/`, `services/`, `hooks/`, `store/`, `theme/`, `components/`, `utils/`, `types/`).
- Screens never call Firestore directly. Services do reads and writes; custom hooks wrap `onSnapshot` and return typed state. Subscribe only to the selected character.
- Colours, spacing and typography come from theme tokens via a theme hook; never hard-code colours in components. Dark-first, accessible contrast, large touch targets, respect reduced motion, screen-reader labels.
- Every data screen has loading (skeleton), empty, error, offline and stale states. Show source and last-sync time; never label last-known data as live.
- Use named TypeScript interfaces and types; do not inline multi-line generics. No `any` without a comment explaining why. No dynamic imports.
- Firestore writes never contain `undefined`; omit optional fields with conditional spreads. Use server timestamps and include `schemaVersion`.
- Functions return typed errors and set timeout, concurrency and max instances explicitly.
- Deliver complete files when presenting code to Rob, not partial diffs.
- UK English in UI copy, comments and docs.

## Data and security essentials
- Firestore rules default deny. Clients read only their own data. Telemetry, quotas, entitlements, devices and pairing records are written by the server only.
- The RuneLite plugin never writes to Firestore. It calls only the HTTPS ingest endpoint with a scoped, revocable device credential; the server derives uid and character from that credential.
- Character identity is the RuneLite account hash, stored only as an HMAC (`accountKey`). RSN is a mutable display name. Never merge characters silently (SPEC §7).
- Account hashes are Java `long` values: always serialise them as decimal strings, because they exceed JavaScript's safe integer range.
- Entitlements come only from verified RevenueCat webhooks; never trust a client-supplied premium flag.
- AI: deterministic code calculates, Gemini explains. Treat retrieved text and user input as untrusted. Validate model output with Zod. The model has no tools and no write access.
- External providers are reached only through cached server-side adapters with timeouts, backoff with jitter, circuit breakers and fixtures. Mobile clients never poll external APIs. Send a descriptive User-Agent with contact details.
- Tests use synthetic fixtures only, never real player data. Run emulator integration tests before any deploy.

## Commands
Planned script names: create them during scaffolding and correct this table if they differ.

| Task | Command |
|---|---|
| Install | `npm install` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm test` |
| Emulator tests | `npm run test:emulators` |
| Start emulators | `npm run emulators` |
| Mobile dev server | `npm run mobile` |
| Expo dependency check | `npx expo install --check` (in `apps/mobile`) |
| RuneLite plugin | `./gradlew run` / `./gradlew test` (in `integrations/runelite`) |
