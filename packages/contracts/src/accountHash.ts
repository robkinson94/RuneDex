import { z } from 'zod';

/**
 * RuneLite account hashes are Java `long` values, which exceed JavaScript's safe integer range.
 * They are always carried as canonical decimal strings and compared as BigInt, never as numbers.
 */
const JAVA_LONG_MIN = -(2n ** 63n);
const JAVA_LONG_MAX = 2n ** 63n - 1n;

/**
 * Value RuneLite reports when no account is logged in.
 * ASSUMPTION (SPEC §7): believed to be -1; to be verified in the Stage 1 spike (ADR-001).
 */
export const LOGGED_OUT_ACCOUNT_HASH = '-1';

// Canonical form only: no leading zeros, no "+", no "-0".
const CANONICAL_DECIMAL = /^(0|-?[1-9]\d{0,18})$/;

export const javaLongStringSchema = z
  .string()
  .regex(CANONICAL_DECIMAL, 'Expected a canonical decimal integer string')
  // Zod 4 runs refinements even after the regex check fails, so re-check before BigInt(),
  // which throws on non-integer strings.
  .refine((value) => {
    if (!CANONICAL_DECIMAL.test(value)) return false;
    const parsed = BigInt(value);
    return parsed >= JAVA_LONG_MIN && parsed <= JAVA_LONG_MAX;
  }, 'Outside the Java long range');

/** A logged-in RuneLite account hash. Never log or store the raw value (SPEC §7). */
export const accountHashSchema = javaLongStringSchema.refine(
  (value) => value !== LOGGED_OUT_ACCOUNT_HASH,
  'No account is logged in',
);

export type AccountHash = z.infer<typeof accountHashSchema>;
