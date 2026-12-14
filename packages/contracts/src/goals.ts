import { z } from 'zod';
import { skillKeySchema } from './skills';

export const MIN_GOAL_TARGET_LEVEL = 2;
export const MAX_GOAL_TARGET_LEVEL = 99;
/** Upper bound on active goals per character, enforced in the app (rules cannot count). */
export const MAX_GOALS_PER_CHARACTER = 20;

export const goalStatusSchema = z.enum(['active', 'completed']);
export type GoalStatus = z.infer<typeof goalStatusSchema>;

/**
 * users/{uid}/characters/{cid}/goals/{gid}. Written by the app; Firestore rules enforce the same
 * shape (firebase/firestore.rules). Only skill-level goals for now (SPEC §9 targetType).
 */
export const skillGoalInputSchema = z
  .object({
    targetType: z.literal('skillLevel'),
    skill: skillKeySchema,
    targetLevel: z.number().int().min(MIN_GOAL_TARGET_LEVEL).max(MAX_GOAL_TARGET_LEVEL),
  })
  .strict();
export type SkillGoalInput = z.infer<typeof skillGoalInputSchema>;

export const goalSchema = skillGoalInputSchema.extend({
  id: z.string().min(1),
  status: goalStatusSchema,
  createdAt: z.iso.datetime().nullable(),
});
export type Goal = z.infer<typeof goalSchema>;
