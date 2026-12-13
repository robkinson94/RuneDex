# ADR-004: Character identity

- **Status:** Proposed
- **Date:** 13 December 2026

## Context
RuneScape names (RSNs) change, so they cannot identify a character (SPEC §7).

## Decision (proposed)
- **Stable identity** is the RuneLite account hash, a Java `long`. It is always carried as a canonical decimal string, never a JavaScript number (`packages/contracts/src/accountHash.ts`).
- The raw hash is never stored or logged. The server stores `accountKey = HMAC-SHA256(accountHash, secret)`, with the secret in Secret Manager.
- **Hiscores-only characters** have a generated `characterId`, an RSN, `accountKey: null` and `ownershipStatus: 'publicLookup'`.
- **Pairing** sets `accountKey` and `ownershipStatus: 'paired'` on first telemetry; an RSN difference is confirmed by the user.
- Server-only `accountKeys/{accountKey}` → `{ uid, characterId }` enforces one game account per RuneDex user (`ACCOUNT_ALREADY_LINKED`).
- A hash whose key differs from the character's `accountKey` is rejected with `ACCOUNT_MISMATCH`. Characters are never silently merged.
- RSN history is bounded (proposed last 10).

## Consequences
- Data export reports only "linked RuneScape account: yes/no".
- Rotating the HMAC secret would require re-keying `accountKeys`; plan a key-version field before launch.

## Verification still needed
- [ ] Logged-out account hash value (believed `-1`) from the ADR-001 spike. Currently treated as "no account" by `accountHashSchema`.
