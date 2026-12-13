import { accountTypeSchema, rsnSchema } from '@runedex/contracts';
import { z } from 'zod';

export const addCharacterSchema = z.object({
  rsn: rsnSchema,
  accountType: accountTypeSchema,
});

export type AddCharacterValues = z.infer<typeof addCharacterSchema>;
