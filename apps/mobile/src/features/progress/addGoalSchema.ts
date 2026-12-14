import { MAX_GOAL_TARGET_LEVEL, MIN_GOAL_TARGET_LEVEL, skillKeySchema } from '@runedex/contracts';
import { z } from 'zod';

export const addGoalFormSchema = z.object({
  skill: skillKeySchema,
  targetLevel: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, `Enter a level from ${MIN_GOAL_TARGET_LEVEL} to ${MAX_GOAL_TARGET_LEVEL}`)
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(
          MIN_GOAL_TARGET_LEVEL,
          `Enter a level from ${MIN_GOAL_TARGET_LEVEL} to ${MAX_GOAL_TARGET_LEVEL}`,
        )
        .max(
          MAX_GOAL_TARGET_LEVEL,
          `Enter a level from ${MIN_GOAL_TARGET_LEVEL} to ${MAX_GOAL_TARGET_LEVEL}`,
        ),
    ),
});

export type AddGoalFormInput = z.input<typeof addGoalFormSchema>;
export type AddGoalFormValues = z.output<typeof addGoalFormSchema>;
