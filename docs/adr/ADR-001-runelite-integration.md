# ADR-001: RuneLite integration

- **Status:** Proposed (Stage 1 spike run in game on 14 December 2026; bank behaviour still to observe)
- **Date:** 13 December 2026

## Context
RuneDex wants inventory, equipment, skills and bank data from the player's client, with consent. RuneLite exposes these through a local Java API inside the client; there is no remote Jagex REST API for this data (SPEC §6).

Bank Bridge (`https://github.com/theshane0314/bank-bridge-plugin`) is described in the spec as public and BSD-2-Clause licensed. It serves data over a localhost WebSocket with an origin allowlist for a gear-planning website, so it is not a remote sync solution.

## Decision (proposed)
Build a minimal, read-only RuneLite plugin with the official plugin template and tooling. Use Bank Bridge only as a reference for which containers and game values to read. Any copied code keeps its BSD-2-Clause notice and is credited. (No Bank Bridge code has been copied so far.)

Two stages (SPEC §8):
1. **Local spike:** development only, never distributed, no network. Built in `integrations/runelite` (see its README).
2. **Sync plugin:** pairing code, scoped revocable device credential, `POST /v1/telemetry` only. Never writes to Firestore.

Never expose a local WebSocket publicly or ask users to disable security controls.

## Verified API signatures (RuneLite client and API 1.13.10, `javap`, 13 December 2026)
| Need | Verified API |
|---|---|
| Account hash | `long getAccountHash()`, declared on `com.jagex.oldscape.pub.OAuthApi`, which `net.runelite.api.Client` extends. A Java `long`, as SPEC §7 assumes |
| RSN | `Client#getLocalPlayer()` → `Player`; `Actor#getName()` → `String` |
| Game state | `GameStateChanged#getGameState()` → `GameState` (`LOGIN_SCREEN`, `LOGIN_SCREEN_AUTHENTICATOR`, `LOGGING_IN`, `LOADING`, `LOGGED_IN`, `CONNECTION_LOST`, `HOPPING`, …) |
| Containers | `ItemContainerChanged(int containerId, ItemContainer)`; `ItemContainer#getItems()` → `Item[]`; `Item#getId()`, `Item#getQuantity()` |
| Container IDs | `net.runelite.api.gameval.InventoryID`: `INV = 93`, `WORN = 94`, `BANK = 95`. The older `net.runelite.api.InventoryID` enum is deprecated |
| Stats | `StatChanged#getSkill()`, `getXp()`, `getLevel()`, `getBoostedLevel()`; `Skill` includes `SAILING` (matches the Hiscores) |
| Dev-only plugin | `@PluginDescriptor(developerPlugin = true)` |

## In-game findings (spike run by Rob, RuneLite 1.13.10 development client, 14 December 2026)
| Question | Observed |
|---|---|
| Account hash before any login | `-1` at client start and on the first login screen |
| Account hash while logged in | Present (not `-1`) from the first game tick after `LOGGED_IN` |
| **Account hash after logout** | **Still the previous account's hash** at `LOGIN_SCREEN`; it is *not* reset to `-1` |
| Login sequence | `LOGGING_IN` → `LOADING` → `LOGGED_IN`, about 6 seconds |
| **Loading screens** | `LOADING` → `LOGGED_IN` also happens mid-session (region change) without logging out; containers and stats do **not** re-fire |
| Initial snapshot | Inventory (28 slots) and equipment (13 slots) `ItemContainerChanged` fire in the same second as `LOGGED_IN`; 24 `StatChanged` events (one per skill including Sailing, not Overall) |
| RSN | `Actor#getName()` available on the first `GameTick` after `LOGGED_IN` |
| Equip / unequip | Separate inventory and equipment events, about 1 second apart, 1 slot changed in each |
| Move / drop | Moving an item: 2 slots changed, totals unchanged. Dropping: 1 slot changed |
| XP | `StatChanged` per XP drop (combat produced an Attack and a Hitpoints event per hit) |
| Bank | **Not yet observed** (no bank nearby) |
| World hop | Not yet observed |

### Consequences for the sync plugin (Stage 2)
- Detect logout from `GameStateChanged` (`LOGIN_SCREEN`, `CONNECTION_LOST`), never from `getAccountHash() == -1`. Read the account hash only while `LOGGED_IN`, and re-read it on every new login (a different account may log in without the hash first resetting).
- Treat a session as starting on `LOGGING_IN` → … → `LOGGED_IN`; a bare `LOADING` → `LOGGED_IN` is a loading screen within the same session and must not trigger a new snapshot or session.
- The initial snapshot (inventory, equipment, all skills) arrives automatically on login, so the plugin can send a full snapshot without player action.
- One player action can fire several container events within a second or two, so coalescing (SPEC §8, proposed 2–5 s) is required. Combat produces frequent `StatChanged` events; batch XP rather than sending per event.

## Still to observe
- [ ] Bank: does `ItemContainerChanged` for `BANK` fire on open, and again on reopen? Bank size and occupied slots.
- [ ] World hop: states and whether containers re-fire.

## Plugin Hub considerations (before any Stage 2 submission)
From the template's contributor guidance (example-plugin, October 2026):
- Plugin code must be Java 11, use no reflection, and carry a permissive licence such as BSD-2. The RuneDex repository is currently UNLICENSED, so the plugin will need its own licence or repository.
- A config option that sends data to a third-party server must be **off by default** and show RuneLite's standard warning about submitting the user's IP address. This fits the explicit pairing and consent design.
- Use OkHttp (injected) for HTTP, never on the client thread.
- The template asks AI-assisted Plugin Hub PRs to carry a "Generated-by" footer. That conflicts with Apexcraft's white-label policy; Rob to decide before any submission.

## Verification still needed
- [ ] Re-check Bank Bridge's licence file at the time of any copying; record the commit and licence text here.
- [ ] In-game findings above, from Rob running `./gradlew run`.
- [ ] Written answer from RuneLite Plugin Hub maintainers (Phase 0 question 2).
