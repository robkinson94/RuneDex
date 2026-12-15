import { z } from 'zod';
import { REFERENCE_LICENCE } from './reference';
import { skillKeySchema } from './skills';

/** Wiki page titles as quest identifiers (stable in practice; renames are rare). */
export const questTitleSchema = z.string().min(1).max(200);

/** A skill level, from the wiki's tagged skill requirement (`data-skill`, `data-level`). */
export const questSkillRequirementSchema = z.object({
  kind: z.literal('skill'),
  skill: skillKeySchema,
  level: z.number().int().min(1).max(99),
  /** Null when the wiki does not say whether boosts count. */
  boostable: z.boolean().nullable(),
  /** False when the quest can be started before reaching the level; null when unknown. */
  requiredToStart: z.boolean().nullable(),
  /** Extra wording next to the requirement on the wiki, as plain text. */
  note: z.string().min(1).max(300).nullable(),
});

/** Completion of another released quest (a direct prerequisite; the graph gives the rest). */
export const questQuestRequirementSchema = z.object({
  kind: z.literal('quest'),
  title: questTitleSchema,
});

export const questPointsRequirementSchema = z.object({
  kind: z.literal('questPoints'),
  points: z.number().int().min(1).max(1_000),
});

/**
 * Anything RuneDex does not evaluate (combat ability, items, partial completion, miniquests,
 * favour), kept as the wiki's wording in plain text so it is shown, never silently dropped.
 */
export const questOtherRequirementSchema = z.object({
  kind: z.literal('other'),
  text: z.string().min(1).max(500),
});

export const questRequirementSchema = z.discriminatedUnion('kind', [
  questSkillRequirementSchema,
  questQuestRequirementSchema,
  questPointsRequirementSchema,
  questOtherRequirementSchema,
]);

export type QuestRequirement = z.infer<typeof questRequirementSchema>;

export const referenceQuestSchema = z.object({
  title: questTitleSchema,
  /** The wiki's release number, e.g. "116" or "100.1" for Recipe for Disaster parts. */
  number: z.string().regex(/^\d+(\.\d+)?$/),
  members: z.boolean(),
  difficulty: z.string().min(1).max(50).nullable(),
  length: z.string().min(1).max(50).nullable(),
  questPoints: z.number().int().min(0).max(100),
  series: z.string().min(1).max(200).nullable(),
  /**
   * Parent quest when this is one part of a quest the wiki lists in parts (Recipe for Disaster).
   * The parent's requirements are then its parts, and its quest points are earned through them.
   */
  partOf: questTitleSchema.nullable(),
  /** Null when the wiki has no requirements data for the quest (unknown, not "none"). */
  requirements: z.array(questRequirementSchema).max(100).nullable(),
});

export type ReferenceQuest = z.infer<typeof referenceQuestSchema>;

/** The whole quest list in one document: referenceIndexes/quests/versions/{version}. */
export const questsDocumentSchema = z.object({
  quests: z.array(referenceQuestSchema).max(1_000),
  /** Wiki revisions the data came from, so every requirement can be traced to its source. */
  sourceRevisions: z.object({
    freeToPlayList: z.number().int().positive(),
    membersList: z.number().int().positive(),
  }),
});

export type QuestsDocument = z.infer<typeof questsDocumentSchema>;

/** Manifest at referenceIndexes/quests (ADR-007 pattern: versioned, atomic switch). */
export const questsManifestSchema = z.object({
  currentVersion: z.string().min(1),
  questCount: z.number().int().nonnegative(),
  source: z.literal('osrsWikiQuests'),
  licence: z.literal(REFERENCE_LICENCE),
  fetchedAt: z.iso.datetime(),
});

export type QuestsManifest = z.infer<typeof questsManifestSchema>;

/** Most quests a player can mark: well above the number released (202 in December 2026). */
export const MAX_MARKED_QUESTS = 500;

/**
 * Client view of users/{uid}/characters/{cid}/progress/questMarks: quests the player has
 * marked as done in the app. Firestore rules validate the stored shape (ADR-009).
 */
export const questMarksSchema = z.object({
  completed: z.array(questTitleSchema).max(MAX_MARKED_QUESTS),
  updatedAt: z.iso.datetime().nullable(),
});

export type QuestMarks = z.infer<typeof questMarksSchema>;
