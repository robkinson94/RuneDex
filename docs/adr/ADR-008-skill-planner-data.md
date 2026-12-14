# ADR-008: Skill planner data and what the planner claims

- **Status:** Accepted
- **Date:** 14 December 2026

## Context
The skill planner (SPEC §12, Phase 3) has to suggest ways to reach a goal. The SPEC asks for estimated XP per hour, but also forbids invented figures. Sources checked on 14 December 2026:

- **Wiki training guides** (for example "Pay-to-play Woodcutting training") give XP rates only in prose, with many conditions (gear, boosts, location). They cannot be parsed reliably.
- **Wiki skill calculator data modules** (`Module:Skill calc/<Skill>`) are literal Lua tables with each action's `name`, `level`, `xp` (per action), `members` and `type`, plus an optional display `title`. There are 18 modules, one for every skill except Attack, Strength, Defence, Ranged, Hitpoints and Slayer. One MediaWiki API request fetches all 18, with revision IDs. In the 14 December data there are 2,194 usable actions and about 250 KB normalised. Runecraft uses a constant arithmetic expression (`quantity = (2/16 / 45)`).
- **Combat XP** is a fixed rule per point of damage, from the wiki "Combat Options" page (revision 15366072): 4 XP in the trained skill for Accurate, Aggressive or Defensive melee, or Accurate or Rapid Ranged, plus 1.33 Hitpoints XP. Some monsters give an XP bonus (the wiki Slayer page refers to a monster's experience multiplier).

## Decision
- **Data source:** the server fetches the skill calculator modules daily at 04:15 Europe/London (`refreshReferenceSkillActions`). It uses the same versioned, atomic-switch storage as ADR-007: one document per skill at `referenceIndexes/skillActions/versions/{version}/skills/{skill}`.
- **Parsing:** a strict literal-only Lua parser handles strings, numbers, booleans, nil, nested tables and comments, plus `+ - * /` arithmetic on number literals. Variables, calls and concatenation are rejected, so a module that starts computing values is reported as a format change, not half-read. No code is evaluated.
- **Validation:** entries are validated one by one. A module with more than 5% of its entries unreadable, or any missing module, fails the refresh, and the last good version stays live.
- **Planner claims:** the planner counts **actions to the goal** (XP remaining ÷ XP per action, rounded up) and lists unlocks on the way. It does **not** estimate XP per hour for a method. Time estimates come only from the player's own measured session rate. Options are ordered by level (highest first) and labelled as such, not as "best".
- **Combat skills:** the planner shows the **damage to deal**, from the verified rule, and says that monster XP bonuses lower it. Slayer has no plan.
- **Licence and attribution:** every option links to its wiki page, and the plan shows the wiki attribution (CC BY-NC-SA 3.0) with freshness. As with ADR-007, this data stays in the free tier until Phase 0 question 3 is answered.

## Consequences
- Counts are honest upper bounds: they ignore outfits, boosts and moving to new unlocks part-way.
- Comparing methods by speed needs XP-per-hour data the wiki does not publish in structured form. That would be a later, curated, sourced dataset, with an ADR of its own.
- Requirements beyond level (quests, items, areas) are not modelled yet. The wiki page link covers them for now. The quest and unlock planner will add them.

## Verification still needed
- [ ] Written answer from Weird Gloop on paid-tier use of wiki-derived data (Phase 0 question 3).
- [ ] Confirm the daily request to `api.php` matches the wiki's API etiquette (one bulk request a day, with a descriptive User-Agent; no stated limit found).
