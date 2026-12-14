# Policy review log (Phase 0)

Questions from SPEC §3. Record each request, the date sent, the response and the outcome. Nothing is distributed or monetised until the relevant row has a written answer.

| # | To | Question (summary) | Sent | Response | Outcome |
|---|---|---|---|---|---|
| 1 | Jagex | Is a free-with-paid-tier companion app called "RuneDex", showing player stats and using OSRS names and terminology, permitted? Required attribution and disclaimers? | Not sent | — | Open |
| 2 | RuneLite Plugin Hub maintainers | Would a consented, paired plugin that sends inventory, equipment, bank and skill data to a remote service be accepted? Does a paid companion tier change that if the plugin and basic sync stay free? | Not sent | — | Open |
| 3 | OSRS Wiki / Weird Gloop | Can wiki-derived text and structured data be used in an app with a paid tier, and on what terms? (Verify the current licence; believed CC BY-NC-SA 3.0.) | Not sent | — | Open. Until answered, wiki content stays free-tier only |
| 4 | prices.runescape.wiki | Acceptable request patterns and attribution | Not sent | Published guidance read 13 Dec 2026: descriptive User-Agent, bulk requests, no stated rate limit; site licence CC BY-NC-SA 3.0 (see ADR-007) | Open: attribution and commercial terms for API data not stated |
| 5 | Name check | "RuneDex" trademark conflicts and app-store availability | Not checked | — | Open |

## Findings from published policies (read 14 December 2026; not a substitute for written answers)

### Jagex Fan Content Policy, version 1.4 (29 September 2026)
Source: https://legal.jagex.com/docs/policies/fan-content-policy.md (the old jagex.com URL redirects to legal.jagex.com).

- **6.1.3 Apps (blocking for distribution):** "We realise that many of you have good intentions in creating companion, guide and other apps aimed at supporting or improving gameplay, but this has been a frequent vector for phishing and other malware, and we cannot therefore allow the use of Jagex Property in this context." The only exception (4.1.6) is plugins "as part of official programs".
- "Jagex Property" includes "any visual representation of all aspects of the in-game environment" and screenshots. Game sprites, item and skill icons and screenshots therefore cannot be used in RuneDex.
- **Open question:** whether in-game text (item names, examine text, skill and quest names) counts as Jagex Property in an app. Assume it may until Jagex answers.
- 3.1: the licence is non-commercial; 6.1.1: no commercial gain from content using Jagex Property; 6.1.6: no content imitating Jagex's or implying Jagex approval.
- 8.1 credit wording (if any Jagex Property is ever used under licence): "Created using intellectual property belonging to Jagex Limited under the terms of Jagex's Fan Content Policy. This content is not endorsed by or affiliated with Jagex."
- 14: anything beyond the policy needs a separate agreement. "We generally won't grant licenses to individuals for relatively small-scale productions." Request form: https://jagex.eu.qualtrics.com/jfe/form/SV_3NIqzCDSArgbPW6; contact IP@Jagex.com.

**Consequence:** Phase 0 question 1 is now the most important open question. RuneDex must not be distributed until Jagex answers in writing whether a companion app may show game data (stats, item names) at all, and on what terms. Design uses only original or licensed assets.

### Licensed assets checked for the redesign
| Asset | Licence | Conditions | Source |
|---|---|---|---|
| game-icons.net icons (SVG) | CC BY 3.0 (some public domain) | Credit each icon's author, e.g. "Icons made by {author}. Available on https://game-icons.net", reachable from a menu | https://game-icons.net/about.html, /faq.html |
| Kenney assets (e.g. UI Pack RPG Expansion) | CC0 | No attribution required; do not use the Kenney logo on its own | https://kenney.nl/support |
| Cinzel, Pixelify Sans, Inter fonts | SIL OFL 1.1 | Embedding and redistribution allowed; keep the licence | google/fonts repository OFL.txt files |
