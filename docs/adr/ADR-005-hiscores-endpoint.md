# ADR-005: Hiscores endpoint

- **Status:** Accepted
- **Date:** 13 December 2026

## Context
Jagex publishes OSRS Hiscores at `index_lite.ws` (positional CSV) and, it turns out, `index_lite.json`. Positional CSV breaks silently when Jagex adds or reorders activities.

## Findings (two read-only requests, 13 December 2026)
- `GET https://secure.runescape.com/m=hiscore_oldschool/index_lite.json?player=NAME` returns `200 application/json`:
  `{ name, skills: [{ id, name, rank, level, xp }], activities: [{ id, name, rank, score }] }`.
- 25 skill entries (Overall plus 24 skills, including **Sailing**) and 92 activities; `id` is contiguous from 0.
- `name` echoes the requested spelling and capitalisation; it is **not** a canonical display name (confirmed on the live dev deployment: requesting `lynx titan` returns `"name": "lynx titan"`). RuneDex therefore shows the name as the user typed it.
- Unranked skills: `rank: -1` with placeholder `level: 1, xp: 0`. Unranked activities: `rank: -1, score: -1`.
- Overall XP can exceed 2³¹ (it was 4.6 billion), which is still within JavaScript's safe integer range.
- Unknown player: `404` with an HTML body. The CSV endpoint has the same row count (117) and also returns 404.
- The site is behind Cloudflare. No published rate limit was found.

## Decision
Use the **JSON endpoint**, mapping entries **by name, never by position** (`packages/providers/src/hiscores/`).
- Unranked entries become `null` for rank, level and XP. The placeholders are not real values, so the app shows "Unranked" rather than level 1.
- An unknown new skill name is kept in `unrecognisedSkills` (additive drift) and does not fail.
- A missing known skill, invalid JSON, or out-of-range values fail as `schemaChanged`.
- 404 → `notFound` (no retry, not a provider fault). 429 → `rateLimited` (no retry). 5xx, network errors and timeouts are retried with exponential backoff and full jitter (3 attempts), and count towards a circuit breaker (5 failures, 30 s cooldown).
- Results are cached in memory per instance for 15 minutes, keyed by normalised name (lower case, underscores as spaces). Public data, so sharing across users is safe.
- Fixtures in `packages/providers/src/hiscores/__fixtures__/` are synthetic, generated in the verified shape. No real player responses are committed.

## Consequences
- Ironman-specific Hiscores (separate endpoints) are not used yet. The main Hiscores include all account types; account type is user-declared.
- The cache is per function instance. A shared Firestore cache can be added if traffic justifies it.

## Verification still needed
- [ ] Whether hyphens in names are equivalent to spaces on the Hiscores (currently treated as distinct).
