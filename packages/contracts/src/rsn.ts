import { z } from 'zod';

/**
 * RuneScape names: 1–12 characters of letters, digits, spaces, hyphens and underscores.
 * ASSUMPTION: Jagex's published naming rules; re-check if valid names are rejected.
 */
export const RSN_MAX_LENGTH = 12;
const RSN_PATTERN = /^[A-Za-z0-9 _-]+$/;

export const rsnSchema = z
  .string()
  .trim()
  .min(1, 'Enter your RuneScape name')
  .max(RSN_MAX_LENGTH, `RuneScape names are at most ${RSN_MAX_LENGTH} characters`)
  .regex(RSN_PATTERN, 'Use only letters, numbers, spaces, hyphens and underscores');

export type Rsn = z.infer<typeof rsnSchema>;

/**
 * Key for caching and comparing RSNs: lower case, underscores as spaces, whitespace collapsed.
 * Hyphens are kept because we have not verified that the Hiscores treat them as spaces.
 */
export function normaliseRsn(rsn: string): string {
  return rsn.trim().toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');
}
