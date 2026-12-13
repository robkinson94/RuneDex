import { z } from 'zod';

/**
 * Typed error codes returned by callable functions in `HttpsError.details.code`.
 * The mobile app maps these to user-facing copy; never show raw server messages.
 */
export const runeDexErrorCodeSchema = z.enum([
  'INVALID_ARGUMENT',
  'UNAUTHENTICATED',
  'RATE_LIMITED',
  'PLAYER_NOT_FOUND',
  'PROVIDER_UNAVAILABLE',
  'PROVIDER_SCHEMA_CHANGED',
  'CHARACTER_NOT_FOUND',
  'CHARACTER_LIMIT_REACHED',
  'RSN_CHANGE_REQUIRES_CONFIRMATION',
  'INTERNAL',
]);

export type RuneDexErrorCode = z.infer<typeof runeDexErrorCodeSchema>;

export const runeDexErrorDetailsSchema = z.object({
  code: runeDexErrorCodeSchema,
});

export type RuneDexErrorDetails = z.infer<typeof runeDexErrorDetailsSchema>;
