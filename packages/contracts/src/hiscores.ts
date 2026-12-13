import { z } from 'zod';
import { skillKeySchema } from './skills';

/**
 * Raw response from Jagex's index_lite.json (verified 13 December 2026, ADR-005).
 * Unranked entries use -1. Field names are relied on; positions are not.
 * Unknown extra fields are tolerated so additive changes do not break imports.
 */
export const rawHiscoresSkillSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  rank: z.number().int(),
  level: z.number().int(),
  xp: z.number().int(),
});

export const rawHiscoresActivitySchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  rank: z.number().int(),
  score: z.number().int(),
});

export const rawHiscoresResponseSchema = z.object({
  name: z.string().min(1),
  skills: z.array(rawHiscoresSkillSchema).min(1).max(100),
  activities: z.array(rawHiscoresActivitySchema).max(500),
});

export type RawHiscoresResponse = z.infer<typeof rawHiscoresResponseSchema>;

/**
 * A skill as stored by RuneDex. `null` means unknown: the Hiscores report unranked skills as
 * level 1 / 0 XP whatever the real values, so those values are not trusted.
 */
export const hiscoresSkillSchema = z.object({
  rank: z.number().int().positive().nullable(),
  level: z.number().int().min(1).max(99).nullable(),
  xp: z.number().int().min(0).max(200_000_000).nullable(),
});

export type HiscoresSkill = z.infer<typeof hiscoresSkillSchema>;

export const hiscoresOverallSchema = z.object({
  rank: z.number().int().positive().nullable(),
  level: z.number().int().min(0).nullable(),
  xp: z.number().int().min(0).nullable(),
});

export type HiscoresOverall = z.infer<typeof hiscoresOverallSchema>;

export const hiscoresSnapshotSchema = z.object({
  /**
   * Name as returned by the Hiscores. Verified 13 December 2026: this echoes the requested
   * spelling and capitalisation; it is not Jagex's canonical display name.
   */
  rsn: z.string().min(1),
  overall: hiscoresOverallSchema,
  skills: z.record(skillKeySchema, hiscoresSkillSchema),
  /** Skill names the Hiscores returned that RuneDex does not know yet (schema drift signal). */
  unrecognisedSkills: z.array(z.string()).max(50),
  /** ISO 8601 time the server fetched the data. */
  fetchedAt: z.iso.datetime(),
});

export type HiscoresSnapshot = z.infer<typeof hiscoresSnapshotSchema>;
