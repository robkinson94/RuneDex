import { z } from 'zod';
import { REFERENCE_LICENCE } from './reference';
import { skillKeySchema, type SkillKey } from './skills';

/**
 * Skills with an OSRS Wiki skill calculator data module (`Module:Skill calc/<Skill>`, verified
 * 14 December 2026). Combat skills and Slayer have none: their XP comes from damage and tasks.
 */
export const SKILL_CALC_SKILLS = [
  'agility',
  'construction',
  'cooking',
  'crafting',
  'farming',
  'firemaking',
  'fishing',
  'fletching',
  'herblore',
  'hunter',
  'magic',
  'mining',
  'prayer',
  'runecraft',
  'sailing',
  'smithing',
  'thieving',
  'woodcutting',
] as const satisfies readonly SkillKey[];

export type SkillCalcSkill = (typeof SKILL_CALC_SKILLS)[number];

/**
 * One way to earn XP, normalised from a wiki skill calculator entry: an item made, a log cut,
 * a lap run, a spell cast. `xp` is per action as the wiki states it, before outfits or boosts.
 */
export const skillActionSchema = z.object({
  name: z.string().min(1).max(200),
  /** Fuller wiki label when it differs from `name`, e.g. "Bronze bar (smelting & smithing)". */
  label: z.string().min(1).max(200).nullable(),
  level: z.number().int().min(1).max(99),
  xp: z.number().positive().max(1_000_000),
  /** Null when the wiki entry does not say. */
  members: z.boolean().nullable(),
  /** The wiki's grouping, e.g. "Regular", "Pickpocket"; null when absent. */
  category: z.string().min(1).max(100).nullable(),
});

export type SkillAction = z.infer<typeof skillActionSchema>;

/** One document per skill: referenceIndexes/skillActions/versions/{version}/skills/{skill}. */
export const skillActionsDocumentSchema = z.object({
  skill: skillKeySchema,
  actions: z.array(skillActionSchema).max(2_000),
  /** Wiki revision the data came from, so every figure can be traced to its source. */
  sourceRevisionId: z.number().int().positive(),
});

export type SkillActionsDocument = z.infer<typeof skillActionsDocumentSchema>;

/** Manifest at referenceIndexes/skillActions (ADR-007 pattern: versioned, atomic switch). */
export const skillActionsManifestSchema = z.object({
  currentVersion: z.string().min(1),
  skills: z.array(skillKeySchema),
  actionCount: z.number().int().nonnegative(),
  source: z.literal('osrsWikiSkillCalc'),
  licence: z.literal(REFERENCE_LICENCE),
  fetchedAt: z.iso.datetime(),
});

export type SkillActionsManifest = z.infer<typeof skillActionsManifestSchema>;

export function skillCalcModuleTitle(skillName: string): string {
  return `Module:Skill calc/${skillName}`;
}

/** Attribution link for an action: the wiki page named after it (`name`). */
export function wikiPageUrl(title: string): string {
  return `https://oldschool.runescape.wiki/w/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}
