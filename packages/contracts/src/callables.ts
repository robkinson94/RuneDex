import { z } from 'zod';
import { accountTypeSchema } from './character';
import { rsnSchema } from './rsn';

/** Callable API version; bump on breaking request/response changes. */
export const CALLABLE_API_VERSION = 1;

export const importHiscoresRequestSchema = z
  .object({
    rsn: rsnSchema,
    accountType: accountTypeSchema.default('normal'),
    /** Refresh or rename an existing character; omit to create the first one. */
    characterId: z.string().min(1).max(128).optional(),
  })
  .strict();

export type ImportHiscoresRequest = z.input<typeof importHiscoresRequestSchema>;
export type ParsedImportHiscoresRequest = z.output<typeof importHiscoresRequestSchema>;

export const importHiscoresResponseSchema = z.object({
  characterId: z.string().min(1),
  rsn: z.string().min(1),
  fetchedAt: z.iso.datetime(),
  /** True when the result came from the server cache rather than a fresh Hiscores request. */
  cached: z.boolean(),
});

export type ImportHiscoresResponse = z.infer<typeof importHiscoresResponseSchema>;
