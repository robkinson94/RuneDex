import { z } from 'zod';

export const providerIdSchema = z.enum(['jagexHiscores']);
export type ProviderId = z.infer<typeof providerIdSchema>;

/** Where a piece of data came from and when, shown to users alongside the data (SPEC §5). */
export const providerMetadataSchema = z.object({
  provider: providerIdSchema,
  fetchedAt: z.iso.datetime(),
});

export type ProviderMetadata = z.infer<typeof providerMetadataSchema>;
