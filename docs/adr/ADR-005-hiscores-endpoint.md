# ADR-005: Hiscores endpoint

- **Status:** Proposed
- **Date:** 13 December 2026

## Context
Jagex publishes OSRS Hiscores at `https://secure.runescape.com/m=hiscore_oldschool/index_lite.ws?player=USERNAME` as positional CSV. A JSON variant (`index_lite.json`) may exist. Positional CSV breaks silently when Jagex adds or reorders activities.

## Decision (proposed)
Use the JSON endpoint **if it is verified to exist and be stable**, because named fields avoid ordering drift. Otherwise use CSV with ordering fixtures that fail loudly when the row count changes.

Either way, the adapter in `packages/providers`:
- handles unranked values, 404 (including after a name change), rate limits and schema drift;
- sends a descriptive User-Agent with contact details;
- caches server-side (proposed 15 minutes) with timeout, backoff with jitter and a circuit breaker;
- treats public stats as public data, not proof of ownership.

## Verification still needed
- [ ] Confirm whether `index_lite.json` exists, its field names and its behaviour for unranked and unknown players.
- [ ] Capture synthetic fixtures (ranked, unranked, 404, malformed). Never commit real player responses.
- [ ] Any published rate-limit or usage guidance from Jagex.
