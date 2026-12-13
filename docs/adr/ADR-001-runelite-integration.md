# ADR-001: RuneLite integration

- **Status:** Proposed
- **Date:** 13 December 2026

## Context
RuneDex wants inventory, equipment, skills and bank data from the player's client, with consent. RuneLite exposes these through a local Java API inside the client; there is no remote Jagex REST API for this data (SPEC §6).

Bank Bridge (`https://github.com/theshane0314/bank-bridge-plugin`) is described in the spec as public and BSD-2-Clause licensed. It serves data over a localhost WebSocket with an origin allowlist for a gear-planning website, so it is not a remote sync solution.

## Decision (proposed)
Build a minimal, read-only RuneLite plugin with the official plugin template and tooling. Use Bank Bridge only as a reference for which containers and game values to read. Any copied code keeps its BSD-2-Clause notice and is credited.

Two stages (SPEC §8):
1. **Local spike** — development only, never distributed, no network. Logs account hash presence, RSN, container and stat changes, bank open with item count, and login state, to confirm real API signatures.
2. **Sync plugin** — pairing code, scoped revocable device credential, `POST /v1/telemetry` only. Never writes to Firestore.

Never expose a local WebSocket publicly or ask users to disable security controls.

## Consequences
- We own the plugin's data minimisation and can keep it read-only.
- Distribution depends on Plugin Hub acceptance of remote sync (Phase 0 question 2). Until answered, nothing beyond the local spike is relied on.

## Verification still needed
- [ ] Re-check Bank Bridge's licence file at the time of any copying; record the commit and licence text here.
- [ ] Record verified RuneLite API signatures from the spike: `Client#getAccountHash()` return type and logged-out value (believed `-1`), item container IDs, stat change events, bank observation.
- [ ] Written answer from RuneLite Plugin Hub maintainers.
