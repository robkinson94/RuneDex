# ADR-009: Quest planner data and quest completion

- **Status:** Accepted
- **Date:** 15 December 2026

## Context
The quest and unlock planner (SPEC §12) needs every released quest, its requirements as a graph, and which quests the player has finished. Sources checked on 15 December 2026:

- **`Module:Questreq/data`** is a clean Lua table of quest and skill requirements. It was last edited in April 2025, though, and has none of the quests released since (The Final Dawn, the Sailing quests, and others). It is not maintained, so it is rejected.
- **The `quest` Bucket table** (`action=bucket`) has one row per quest page, with the `requirements` field as expanded wikitext. Skill levels are tagged spans (`data-skill`, `data-level`). Boost and start markers are titled superscripts. Prerequisites are a nested "Completion of the following quests" list. It is current: it includes quests released in November 2026. It also includes miniquests, guide subpages and unreleased quests, so it cannot define which quests exist.
- **The wiki's quest lists** (`Quests/Free-to-play`, `Quests/Members`) are tables generated from each quest's infobox. They exclude miniquests, future content and guide pages, and give release number, difficulty, length, quest points and series. On 15 December 2026 they list 202 entries: 192 quests plus the 10 parts of Recipe for Disaster. Counted without the parent's 10 points, the quest points total 357, which matches the wiki's stated total.
- **Completion:** the Hiscores do not report quests. The RuneLite plugin could read quest states through the RuneLite API, but that is not built or verified yet.

## Decision
- **Data source:** `refreshReferenceQuests` runs daily at 04:30 Europe/London. It makes three requests (both list pages with `action=parse`, then the Bucket) and stores the result as one versioned document (about 95 KB) at `referenceIndexes/quests/versions/{version}`, with the ADR-007 manifest switch.
- **Parsing:**
  - The lists' table header must match exactly. Quest points must be whole numbers, and titles and release numbers must be unique.
  - Requirements:
    - Tagged skill spans become skill requirements. "Quest points" becomes a quest point requirement. Any other tag (such as Combat level) becomes text.
    - Prerequisites are only the direct (second-level) entries of the quest list that name a released quest. Deeper entries repeat the prerequisites' own prerequisites.
    - Everything else is kept as plain text and never evaluated: combat ability, items, miniquests, partial completion, favour.
  - A quest listed in parts (`Parent/Part` subpages next to the parent) gets `partOf`. The parent's requirements are replaced by its parts.
  - The refresh fails, keeping the last good version, if:
    - more than 5% of quests lack requirements data
    - any prerequisite is missing from the list
    - prerequisites form a cycle
- **Completion:** players mark quests as done in the app. Marks are stored at `users/{uid}/characters/{cid}/progress/questMarks` as `{completed: string[], updatedAt, schemaVersion}`. This is client-written, and Firestore rules validate the keys, a list of at most 500, the server timestamp and the schema version. Writes use array union and array removal, so two devices merge. Marking a quest offers to mark its unfinished prerequisite quests too, because finishing a quest means they were finished. The player confirms this; RuneDex never infers it silently.
- **What the planner claims:**
  - **Can start:** every skill, quest and quest point requirement is met. Text requirements are shown, labelled as not checked.
  - **Locked:** something is not met.
  - **Check:** a level is unknown (for example, unranked on the Hiscores) or the quest has no requirements data.
  - Unmarked quests count as not done, with the wording "not marked as done".
  - The path to a quest lists the unfinished prerequisites in a valid order, the highest level still needed per skill, and any quest point shortfall. It does not rank by effort.
- **Licence:** each quest links to its wiki page with the CC BY-NC-SA 3.0 attribution and freshness. As with ADR-007, it stays in the free tier until Phase 0 question 3 is answered.

## Consequences
- **Manual marking is a chore for established accounts.** Reading quest states from the plugin is the next step, and the marks document stays the fallback for unpaired characters.
- **Some requirements carry the wiki's caveats.** Requirements marked "bypassable" or "not necessary" still count as required, and their notes are shown next to them.
- **Quest titles are the identifiers.** A wiki rename would orphan a mark. The app ignores marks that are not in the list.
- **The skill planner still ignores non-level requirements.** Wiki skill calculator entries do not name the quests they need, so this planner cannot add them.

## Verification still needed
- [ ] Written answer from Weird Gloop on paid-tier use of wiki-derived data (Phase 0 question 3).
- [ ] Confirm that RuneLite's quest state API is suitable for the plugin, and on which thread it must run, before syncing quest completion.
