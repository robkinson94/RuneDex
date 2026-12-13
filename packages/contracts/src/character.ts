import { z } from 'zod';
import { hiscoresOverallSchema, hiscoresSkillSchema } from './hiscores';
import { skillKeySchema } from './skills';

export const accountTypeSchema = z.enum([
  'normal',
  'ironman',
  'hardcoreIronman',
  'ultimateIronman',
  'groupIronman',
  'hardcoreGroupIronman',
]);
export type AccountType = z.infer<typeof accountTypeSchema>;

export const ownershipStatusSchema = z.enum(['publicLookup', 'paired']);
export type OwnershipStatus = z.infer<typeof ownershipStatusSchema>;

export const RSN_HISTORY_LIMIT = 10;

/** Client-side view of users/{uid}/characters/{cid}. Timestamps are converted to ISO strings. */
export const characterSchema = z.object({
  id: z.string().min(1),
  rsn: z.string().min(1),
  rsnHistory: z
    .array(z.object({ rsn: z.string().min(1), changedAt: z.iso.datetime() }))
    .max(RSN_HISTORY_LIMIT),
  accountType: accountTypeSchema,
  ownershipStatus: ownershipStatusSchema,
  lastSyncAt: z.iso.datetime().nullable(),
});

export type Character = z.infer<typeof characterSchema>;

export const characterStateSourceSchema = z.enum(['hiscores', 'runelite']);
export type CharacterStateSource = z.infer<typeof characterStateSourceSchema>;

/** Client-side view of users/{uid}/characters/{cid}/state/current (skills only in Phase 1). */
export const characterStateSchema = z.object({
  source: characterStateSourceSchema,
  observedAt: z.iso.datetime(),
  overall: hiscoresOverallSchema,
  skills: z.record(skillKeySchema, hiscoresSkillSchema),
});

export type CharacterState = z.infer<typeof characterStateSchema>;
