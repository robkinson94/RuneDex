import type { RuneDexErrorCode, RuneDexErrorDetails } from '@runedex/contracts';
import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';

const HTTPS_CODE: Record<RuneDexErrorCode, FunctionsErrorCode> = {
  INVALID_ARGUMENT: 'invalid-argument',
  UNAUTHENTICATED: 'unauthenticated',
  RATE_LIMITED: 'resource-exhausted',
  PLAYER_NOT_FOUND: 'not-found',
  PROVIDER_UNAVAILABLE: 'unavailable',
  PROVIDER_SCHEMA_CHANGED: 'unavailable',
  CHARACTER_NOT_FOUND: 'not-found',
  CHARACTER_LIMIT_REACHED: 'failed-precondition',
  RSN_CHANGE_REQUIRES_CONFIRMATION: 'failed-precondition',
  INTERNAL: 'internal',
};

/** Typed callable error: the client reads `details.code`, never the message. */
export function runeDexError(code: RuneDexErrorCode, message: string): HttpsError {
  const details: RuneDexErrorDetails = { code };
  return new HttpsError(HTTPS_CODE[code], message, details);
}
