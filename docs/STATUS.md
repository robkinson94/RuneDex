# RuneDex — Status

_Last updated: 15 December 2026_

## Current phase

**Phase 1 — foundations and public-data MVP** (SPEC §17). The Hiscores and Dex item slices are deployed to dev and verified live; the app runs on the iOS simulator against dev (sign-in persistence, Dex search and item detail checked with screenshots). Phase 0 permission requests have not been sent yet (see `docs/policy-review.md`).

## SPEC §18 first implementation task

| # | Step | Status |
|---|---|---|
| 1 | Monorepo skeleton, STATUS, `.env.example`, npm scripts | **Done** |
| 2 | ADR-001 to ADR-005 | **Done**. ADR-002 and ADR-005 Accepted on verified evidence; ADR-006 (sign-in) added |
| 3 | `packages/contracts` shared schemas | **Done for Phase 1**: account hash, skills, RSN, Hiscores raw and normalised, provider metadata, typed error codes, character and state, `importHiscores` request/response. Telemetry schema is Phase 2 |
| 4 | Emulator config, deny-by-default rules, isolation tests, fixtures | **Done**: owner-read-only rules, no client writes, 10 rules tests; deployed to dev |
| 5 | Hiscores adapter with fixtures | **Done**: JSON endpoint, name-based mapping, retry with jitter, circuit breaker, 15-minute cache, synthetic fixtures (ranked, unranked, 404, malformed) |
| 6 | `importHiscores` callable | **Done, deployed to dev**: Auth required, Zod-validated, per-uid rate limit, character limit, rename history, config-driven App Check; 10 emulator tests and an emulator smoke test over HTTP |
| 7 | Expo shell: sign-in, RSN entry, skills screen | **Done; boots on the iOS simulator (iPhone 17, iOS 26.5, Expo Go) to the sign-in screen**: email sign-in, auth-guarded routes, add character, skills grid with source, freshness, offline, stale, unranked, loading and error states, pull-to-refresh, rename on 404 |
| 8 | RuneLite Stage 1 local spike | **Run in game (14 December 2026)**; bank and world hop still to observe. Findings in ADR-001, notably: the account hash is **not** reset to `-1` on logout, and `LOGGED_IN` also fires after mid-session loading screens, so the sync plugin must track sessions from game-state transitions. Inventory, equipment and all 24 skills arrive automatically on login |
| 9 | Setup docs and report | **Done** (`README.md`, this file) |
| — | Dex search over cached reference data (SPEC §17) | **Done for items**, deployed: daily `refreshReferenceItems` (prices API v2 `/mapping`, 4,682 items) into versioned chunks (ADR-007); local search (exact, prefix, word, substring, item ID) with a members filter; item detail with wiki link and licence attribution. Monsters and quests are not covered yet |

Remaining Phase 1 scope: the in-game spike run (Rob), and iOS/Android internal builds.

## Phase 2 sync proof of concept (started early at Rob's request, 14 December 2026)

Phase 1 is not formally closed (EAS internal builds outstanding), but the SPEC §8 sync loop works end to end on dev:

| Part | State |
|---|---|
| Contracts | Telemetry envelope (`snapshot`, `inventory`, `equipment`, `skills`, `bank`, plus `heartbeat` and `logout`, which extend the SPEC's kinds), pairing, consent, device and typed error codes |
| Functions | `createPairingCode` and `revokeDevice` callables; `syncApi` (`POST /v1/pair`, `POST /v1/telemetry`) with hashed device tokens, per-IP and per-device rate limits, a 256 KB body cap, consent enforcement, sequence-based de-duplication, a snapshot-before-deltas rule and HMAC account keys (`ACCOUNT_KEY_HMAC_SECRET` in Secret Manager). Deployed to dev |
| Tests | 18 sync emulator tests covering the SPEC §8 acceptance list (pairing replay and expiry, consent, snapshot and deltas, duplicates and out-of-order delivery, logout, revocation, `ACCOUNT_MISMATCH`, `ACCOUNT_ALREADY_LINKED`, RSN changes held for confirmation, bank aggregation) plus a check that the raw account hash is never written |
| App | Pair RuneLite screen (step-by-step, code countdown, "code accepted" stage), synced equipment, 28-slot inventory and skills, connection status (connected, not responding after 120 s, logged out), devices list with Disconnect |
| Plugin | `RuneDexSyncPlugin` (developer-only): session tracking from game-state transitions, snapshot on login, 3 s coalescing, one request in flight, 60 s heartbeat, exponential backoff, logout message, pause on account mismatch; 20 JUnit tests |
| Live test (Rob) | Paired, logged in, snapshot and continuous skill updates received with no failures; equipment and inventory shown in the app on the simulator |

**RSN confirmation (done, 14 December 2026, deployed to dev):** a different name reported by RuneLite is shown on the Character screen with an "Update to …" button. The `confirmReportedRsn` callable applies it only if it still matches the latest report (`REPORTED_RSN_CHANGED` otherwise) and moves the old name into the bounded history. Reported names are stored with plain spaces (the client can send non-breaking spaces), and the prompt clears itself if RuneLite reports the stored name again. 6 new emulator tests, 2 component tests.

### Known gaps (next)
- **Consent changes after pairing:** turning a category on later needs a new pairing code (consent is recorded at pairing).
- **Bank and world hop** still to observe live; the bank path is covered by emulator tests.
- **Device credential storage:** the plugin keeps its token in RuneLite's config file (masked in the UI). RuneLite has no secure store, so this is noted for the Plugin Hub review.
- **XP batching:** skills are sent about every 5 seconds during combat; consider a longer window for XP-only changes.

## Phase 3 first slice: skill goals (14 December 2026)

- **Progress tab:** set a target level per skill (up to 20 goals per character). Each goal shows XP remaining and percentage complete (measured from XP 0, so it reflects the exponential curve), plus a time estimate.
- **Estimates use only the player's own measured rate** for that skill this session (at least 5 minutes and 1,000 XP), labelled as an estimate. Otherwise the card explains how to get one. No invented XP rates (SPEC §12).
- **Home** shows the unfinished goal closest to completion.
- **Goals are the first client-written data.** Firestore rules validate the shape, skill list, level range, owner, existing character and server timestamp; 13 rules tests check this, including every skill in the contract.
- **Session XP:** the sync plugin now sends item names from the game cache (untradeables such as coins are named), each login snapshot records an XP baseline, and the app shows XP gained this session in total and per skill. Totals now update on every skill change.

## Phase 3 second slice: skill planner (14 December 2026, deployed to dev)

ADR-008 has the data source and exactly what the planner claims.
- **Data:** `refreshReferenceSkillActions` (daily at 04:15 Europe/London) fetches the 18 OSRS Wiki skill calculator modules in one API request. A strict literal-only Lua parser reads them, and they are published as one versioned document per skill. The first run on dev published 2,194 actions (version `7743811618a1d312`); 2 Hunter entries were skipped as unreadable.
- **Planner (`packages/domain`):**
  - lists unlocked options, highest level first, with actions to the goal (rounded up)
  - lists unlocks on the way, with XP to each
  - has a free-to-play filter
  - for Attack, Strength, Defence, Ranged and Hitpoints, which have no catalogue, shows damage to deal from the verified XP-per-damage rule
  - does not estimate XP per hour; time comes only from the player's measured session rate
- **App:**
  - **Plan training** on goal cards (Progress and Home), not offered for Slayer, opens `goals/[id]`
  - each option links to its wiki page, and the plan shows the licence attribution and freshness
  - has loading, error, offline, unknown-XP and no-catalogue states
  - checked on the simulator against live dev data: an Attack goal (combat plan) and a temporary Woodcutting goal, since deleted
- **Fix found while checking:** the "You are offline" banner stayed up while online. Listeners did not ask for metadata changes, so Firestore never reported that the server had confirmed cached data. The character, state and reference listeners now use `includeMetadataChanges`.
- **Tests:** 17 parser and client tests, 3 sync emulator tests, 8 planner and combat tests, and 6 app tests.

## Phase 3 third slice: quest planner (15 December 2026, deployed to dev)

ADR-009 has the sources, parsing rules and what the planner claims.
- **Data:** `refreshReferenceQuests` (daily at 04:30 Europe/London) reads the wiki's free-to-play and members quest lists and the `quest` Bucket table: three requests. The first run on dev published 202 entries, 192 quests plus the 10 Recipe for Disaster parts (version `5e9d4b9f07f0408c`), with no quest missing requirements data. Checked against the real data: 357 quest points in total, which matches the wiki, with no prerequisite cycles and no missing prerequisites.
- **Domain (`packages/domain` quests):**
  - checks each quest against levels, quests marked as done and quest points
  - finds cycles and missing prerequisites
  - plans the path to a quest: unfinished prerequisites in order, the highest level needed per skill, and the quest point shortfall
- **Completion:** quests are marked as done in the app (`progress/questMarks`, client-written and validated by rules). Marking offers to include unfinished prerequisite quests.
- **App:**
  - Dex has **Items** and **Quests** sections; the quest list has search, filters (all, can start, done) and progress totals
  - the quest detail screen (`dex/quest/[number]`) shows status, marking, the path to the quest, requirements and what the quest leads to
  - each quest links to its wiki page, with the licence attribution and freshness
- **Checked on the simulator against dev:**
  - Animal Magnetism was locked by three prerequisite quests, and all four skill requirements were met.
  - Temporary marks written to Rob's character turned it to "Can start" live. The marks were then deleted (404 afterwards).
  - Dragon Slayer II showed 33 earlier quests.
  - Not tapped on the simulator (no tap tool): the quest list and the in-app mark buttons. Component and rules tests cover them.
- **Not done:** non-level requirements in the skill planner (the skill calculator data does not name quests).

### Quest sync from RuneLite (15 December 2026, sync API deployed to dev)
- **Plugin:**
  - has a new **Quests** share option
  - reads every quest state on the client thread about every 30 seconds after the login snapshot
  - sends a `quests` message only when something changed
  - shows a chat message if the pairing predates quest consent
- **Server:** stores the report at `progress/current`, with Recipe for Disaster parts mapped to wiki titles (ADR-009).
- **App:**
  - synced states win over marks; marks fill the gaps
  - synced quests show "Started", "Done" or "Not done", with "Synced from RuneLite …", and cannot be marked
  - the list summary says where the progress came from
- **Checked:**
  - Plugin build and JUnit tests pass, including 2 new payload tests and the consent test.
  - 2 new emulator ingest tests: storage and mapping, and consent.
  - 3 new contract tests and 3 new app tests.
  - On the simulator, a temporary synced report on Rob's character showed the new states; it was deleted afterwards (404).
  - Not yet run in game.
- **Needs Rob:** in the RuneLite dev client, tick **Quests** under Share, create a new pairing code in the app and pair again (the old pairing has no quest consent), then log in and compare RuneDex with the in-game quest list.
- **Tests:**

  | Area | New tests |
  |---|---|
  | Provider | 17 parser and client tests, 3 wikitext tests |
  | Domain | 12 tests |
  | Contracts | 4 tests |
  | Emulator (quest sync) | 4 tests |
  | Emulator (quest marks rules) | 8 tests |
  | App | 7 tests |

## Android development build (14 December 2026)

Built on EAS (`6b2eee83-820a-4602-9c8c-dd815da84058`, finished 22:55): an internal APK with the development client. EAS generated and holds the Android keystore. Not yet installed on a device: the local Pixel 9 Pro XL emulator is missing its Android 35 system image, and there is no SDK command-line tool to add it.

## Redesign: "Parchment & gold" (14 December 2026)

Original styling only (Jagex Fan Content Policy 6.1.3; see `docs/policy-review.md`).
- **Fonts:** Cinzel headings and Inter body text, both SIL OFL 1.1. The splash screen holds until fonts load, and falls back to system fonts on failure. All type comes from tokens; there are no manual font weights.
- **Palette:** warm brown and gold with parchment highlights. Every text and background pair is checked for WCAG AA in `__tests__/contrast-test.ts`; this caught one failing gold gradient stop.
- **Drawn in code, not image textures:** bevelled `Frame` (gold, bronze and parchment), diamond `Divider` and gold gradient primary buttons, so the app stays small and sharp at any size.
- **Skill icons:** 24 game-icons.net SVGs (CC BY 3.0; Lorc, Delapouite, Sbed, Zeromancer), credited on a new Credits & licences screen under Settings.
- **Performance:** the Dex uses FlashList.
- **iOS header fix:** custom-font titles in a row were mis-measured and clipped, so the title now fills its row.
- **Original app icon:** a gold diamond frame, an open parchment book (the living encyclopaedia) and a gold spark, drawn as SVG with no fonts or third-party art. Sources are in `apps/mobile/assets/source/`; `node scripts/render-icons.mjs` (in `apps/mobile`, using headless Chrome and `sips`) renders the iOS icon (opaque, 1024), the Android adaptive background, foreground and monochrome layers (inside the safe zone), the splash mark and the favicon.

## Environments

| Environment | Firebase project | State |
|---|---|---|
| dev | `runedex-4ac63` (alias `dev` and `default` in `.firebaserc`) | Blaze plan. Firestore `(default)` in **europe-west2** with delete protection. Rules, indexes and the `rateLimits.expiresAt` TTL policy deployed. Web app "RuneDex Mobile" registered; its config is in the gitignored `apps/mobile/.env.local`. Firestore, Identity Toolkit and Secret Manager APIs enabled. A £25/month budget alert already exists (created by Firebase). Auth: Email/Password, Google and Apple enabled (standard Firebase Auth). `importHiscores` and `refreshReferenceItems` (Cloud Scheduler, daily 04:00 Europe/London) deployed in europe-west2 with `PROVIDER_CONTACT` = the GitHub repo URL. Item reference manifest live (4,682 items, 5 chunks). Artifact Registry cleanup policy keeps 7 days of images |
| staging | — | Not created |
| prod | — | Not created |
| local | `demo-runedex` | Emulators only; cannot reach real services |

**EAS:** project `@robkinson94/runedex` (ID `d14c4a56-4deb-4daa-9eb8-1372ae974a63`), linked in `app.json`. `eas init` uploaded the placeholder Expo icon to the project page. No builds yet.

## Verified toolchain (13 December 2026)

| Tool | Version | Note |
|---|---|---|
| Node.js | 22.14 (local) | Vitest 5 needs ≥ 22.12. Functions runtime is Node 22 |
| Expo SDK | 58 (`expo ~58.1.3`, RN 0.88.2, React 19.3.0) | `npx expo install --check` and `expo-doctor` (20/20) pass |
| TypeScript | ~6.0.3 | Not 7.x: typescript-eslint 8.75 supports `<6.1.0`; Expo SDK 58 pins ~6.0.3 |
| ESLint | 9.39 | Not 10.x: `eslint-config-expo`'s plugins do not support ESLint 10 yet. Its React Compiler rules are on and enforced |
| Zod | 4.6 | Refinements still run after a failed check; guard before parsing (see `accountHash.ts`) |
| Firebase JS SDK | 13.5 (`@firebase/auth` 1.13.12) | React Native persistence verified in the bundle (ADR-002) |
| firebase-functions / firebase-admin | 7.4 / 14.6 | `enforceAppCheck` accepts a boolean param (ADR-003) |
| firebase-tools | 15.39 | Warns that Java < 25 will be dropped in v16; local JDK is 21 |
| Jest / jest-expo / RNTL | 30 / 58 / 14 | `render` and events are awaited |

## Decisions and assumptions

- **Single React copy.** Root `package.json` pins `react` and `react-dom` to 19.3.0 with `overrides`, because npm had hoisted a second copy. Update these with the Expo SDK.
- **Workspace packages ship TypeScript source** (`exports` → `src/index.ts`), consumed directly by Metro, Vitest and `tsc`.
- **Functions deploy from a generated directory.** `functions/build.mjs` writes `functions/deploy/` (gitignored) with the esbuild bundle (about 760 KB, `@runedex/*` inlined), a `package.json` listing only runtime dependencies pinned to the lockfile versions, and the `.env` files. `firebase.json` points `source` at it. The first deploy from `functions/` failed because Cloud Build installs `devDependencies` and cannot resolve workspace packages.
- **Functions global setup lives in `functions/src/setup.ts`, imported first**, and each function also sets `region` explicitly. ES module imports run before the importing module's body; with `setGlobalOptions` in `index.ts`, `importHiscores` registered in us-central1. A regression test (`functions/src/index.test.ts`) checks every export runs in europe-west2 on v2.
- **Hiscores** (ADR-005): JSON endpoint mapped by name; unranked values are `null`, never shown as level 1. The `name` field echoes the requested spelling (found on the live test), so the app shows names as users type them.
- **`importHiscores` behaviour:** importing a name you already track refreshes that character (matched by normalised name); a different name beyond the free limit (1) returns `CHARACTER_LIMIT_REACHED`. With `characterId` it refreshes or renames, keeping the last 10 names. Paired characters cannot be renamed through Hiscores and never have their state overwritten by Hiscores. Rate limit: 10 per uid per 10 minutes, in the server-only `rateLimits` collection with TTL cleanup. Logs carry uid, characterId and outcome, never the RSN.
- **Sign-in** (ADR-006, Proposed): email and password for Phase 1.
- **Stale threshold:** Hiscores data older than 24 hours shows a "more than a day old" notice. Offline is shown when Firestore serves the snapshot from cache.
- **Firestore types in the app:** documents are converted (Timestamps to ISO strings) and validated with the `@runedex/contracts` Zod schemas before reaching screens.
- **Provider User-Agent contact** is the `PROVIDER_CONTACT` param in `functions/.env.<alias>` (gitignored; see `functions/.env.example`). `functions/.env.local` (emulator only) uses a non-contact placeholder.
- **Bundle IDs** `dev.robkinson94.runedex`. Not registered with Apple or Google yet.
- **Placeholder art.** The icon, splash and adaptive icons are Expo defaults and must be replaced with original RuneDex art before distribution.
- **System fonts for now**; type scale in `apps/mobile/src/theme/tokens.ts`.
- `npm install` reports audit advisories in transitive dependencies (not yet triaged).

## Incident log

- 13 December 2026: the two ADR-005 probe requests to the Jagex Hiscores sent Rob's personal email address in the User-Agent. Nothing was stored. Provider contact is now a config value Rob chooses.

## Blockers and items needing Rob

1. **Jagex Fan Content Policy 6.1.3 (v1.4, 29 September 2026)** does not allow Jagex Property in companion apps. No game art may be used, and whether game text (item names, examine text) is allowed is unclear. Phase 0 question 1 (Jagex) must be answered in writing before any distribution. Details in `docs/policy-review.md`.
2. **Google and Apple sign-in** are enabled in Firebase but not built into the app (needs a development build).
3. **Phase 0 questions** (SPEC §3) have not been sent.
4. **Staging and prod** Firebase projects do not exist yet.
5. **Java 25** recommended for future firebase-tools releases.

## Next steps

1. Install the Android development build on an emulator or phone and check it (closes the Phase 1 internal build exit criterion together with the iOS build). An iPhone device build needs Rob to run `eas build --profile development --platform ios` for Apple account sign-in.
2. Next time Rob is near a bank (and optionally hops worlds) in the sync client, record those findings in ADR-001.
3. Rob: re-pair with **Quests** shared and check quest sync in game (ADR-009 verification).
4. Phase 3: gear comparisons, then bank analysis.
5. Dex: monsters; GE market prices (`/latest`) as a separate slice with a cost review.

## Running locally against emulators

1. Set `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true` in `apps/mobile/.env.local`.
2. `npm run emulators` (builds functions, starts Auth, Firestore and Functions, plus the emulator UI on port 4000).
3. `npm run mobile`. The app connects to the emulators on the Metro host. Note that the Functions emulator calls the real Hiscores.

## Commands run (13 December 2026, Hiscores slice)

| Command | Result |
|---|---|
| `npm run format:check` | Pass |
| `npm run lint` | Pass (root and mobile, including React Compiler rules) |
| `npm run typecheck` | Pass (firebase tests, contracts, domain, providers, functions, mobile) |
| `npm test` | Pass: contracts 36, domain 25, providers 33, functions 2, mobile 20 |
| `npm run test:emulators` | Pass: 26 (13 rules, 10 `importHiscores` handler, 3 reference sync) |
| Functions emulator smoke test (HTTP callable) | Function registers in europe-west2; unauthenticated → 401 `UNAUTHENTICATED`; invalid or extra fields → 400 `INVALID_ARGUMENT` |
| `npx expo export --platform ios` (unminified) | Bundles; React Native Auth persistence included |
| `firebase deploy --only firestore:rules,firestore:indexes --project dev` | Deployed |
| `firebase deploy --only functions --project dev` | First attempt failed (Cloud Build could not install workspace packages); after moving to `functions/deploy`, deployed |
| Live dev test over HTTP | Unauthenticated 401; import 200 (1.6 s); repeat served from cache (234 ms) with the same character; unknown name 404 `PLAYER_NOT_FOUND`; Firestore state correct (24 skills, unranked Sailing stored as null) |
| `npx expo start --ios` | Bundled 1,830 modules; app opens on the sign-in screen with no runtime warnings |
| Test data cleanup on dev | Smoke-test user, its `users/` tree and rate-limit document deleted (all 404 afterwards) |
| `refreshReferenceItems` triggered manually on dev | Complete; manifest version `e0799373af720abe`, 4,682 items in 5 chunks |
| Simulator (watch-mode Metro) | Session persisted across reload; Dex shows 4,682 items with attribution; item 10344 detail matches the source data |
| `./gradlew build` (integrations/runelite) | Builds against RuneLite 1.13.10; 7 JUnit tests pass |
| `git push -u origin feat/phase-1-foundations` | Pushed (repository is public) |
| RuneLite spike in game (Rob, development client) | Login, equip/unequip, inventory moves, XP and logout observed; findings recorded in ADR-001 |
