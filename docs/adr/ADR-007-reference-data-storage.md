# ADR-007: Reference data storage and licensing

- **Status:** Accepted
- **Date:** 13 December 2026

## Context
The Dex needs searchable item reference data (SPEC §11, §17). The SPEC data model sketches one Firestore document per item (`referenceItems/{id}`). Firestore has no full-text search, and there are 4,682 items (prices API `/mapping`, verified 13 December 2026).

Source and terms, checked 13 December 2026:
- `https://prices.runescape.wiki/api/v2/osrs/mapping`. v2 is current; the Real-time Prices page (revised 9 November 2026) says v1 "may be removed".
- The page asks for a descriptive User-Agent with contact details, bulk requests rather than per-item loops, and states no rate limit.
- OSRS Wiki text is **CC BY-NC-SA 3.0** for revisions since 1 October 2018 (Weird Gloop Licensing page, revised 7 September 2026). Attribution is a link to the source page. Images are licensed per file.
- No page states whether the API data is covered differently from wiki prose, or permits commercial use.

## Decision
- **Storage:** the server writes the normalised items as versioned chunks (1,000 items each, about 5 documents) at `referenceIndexes/items/versions/{version}/chunks/{n}`, with a manifest at `referenceIndexes/items` naming `currentVersion`. The version is a content hash.
- **Atomic switch:** chunks are written first, then the manifest is switched. The previous version is kept for in-flight readers; older versions are deleted.
- **Refresh:** `refreshReferenceItems` runs daily at 04:00 Europe/London. Unchanged data costs one write; changed data about six writes, instead of about 4,700 per-item writes.
- **Client:** loads the chunks once per version (Firestore's cache serves them offline) and searches locally.
- **Licensing:**
  - Signed-in users may read reference data.
  - The app shows "Item data from the Old School RuneScape Wiki, licensed CC BY-NC-SA 3.0" with freshness, and links each item to its wiki page (`Special:Lookup?type=item&id=…`, verified to redirect).
  - Item icons (wiki images) are never used.
  - Per SPEC §3, wiki-derived data stays in the free tier and is never part of what Pro sells until Phase 0 question 3 is answered.

## Consequences
- Server features that need item data (gear optimiser, bank valuation) read the same chunks. Per-item documents can be added later if a feature needs indexed queries.
- Chunks must stay under Firestore's 1 MiB document limit; `syncReferenceItems` refuses to write a chunk over 800 KB.
- Market prices (`/latest`, every 5 minutes) are a separate, later slice with its own cost review.

## Verification still needed
- [ ] Written answer from Weird Gloop on paid-tier use (Phase 0 question 3) and API attribution (question 4).
