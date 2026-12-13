# ADR-001: RuneLite integration

- **Status:** Proposed (Stage 1 spike built; in-game findings pending)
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

## In-game findings (to record from the spike run)
- [ ] Logged-out account hash value (believed `-1`), and whether it changes between login screen and logged in.
- [ ] Whether inventory, equipment and stat events fire automatically on login (initial snapshot), and the count of stat events.
- [ ] Bank event behaviour: fires on open only, and again on reopen?
- [ ] Container behaviour during world hops and loading screens.
- [ ] Event timing relative to `LOGGED_IN` (for "connection status" and stale detection).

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
