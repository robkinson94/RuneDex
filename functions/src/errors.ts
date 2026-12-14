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
  PAIRING_CODE_INVALID: 'not-found',
  PAIRING_CODE_EXPIRED: 'deadline-exceeded',
  DEVICE_REVOKED: 'permission-denied',
  ACCOUNT_ALREADY_LINKED: 'already-exists',
  ACCOUNT_MISMATCH: 'failed-precondition',
  CONSENT_REQUIRED: 'permission-denied',
  PAYLOAD_TOO_LARGE: 'invalid-argument',
  SNAPSHOT_REQUIRED: 'failed-precondition',
  REPORTED_RSN_CHANGED: 'failed-precondition',
  INTERNAL: 'internal',
};

/** HTTP status for the plugin-facing REST API (POST /v1/pair, /v1/telemetry). */
export const HTTP_STATUS: Record<RuneDexErrorCode, number> = {
  INVALID_ARGUMENT: 400,
  UNAUTHENTICATED: 401,
  RATE_LIMITED: 429,
  PLAYER_NOT_FOUND: 404,
  PROVIDER_UNAVAILABLE: 503,
  PROVIDER_SCHEMA_CHANGED: 503,
  CHARACTER_NOT_FOUND: 404,
  CHARACTER_LIMIT_REACHED: 409,
  RSN_CHANGE_REQUIRES_CONFIRMATION: 409,
  PAIRING_CODE_INVALID: 404,
  PAIRING_CODE_EXPIRED: 410,
  DEVICE_REVOKED: 401,
  ACCOUNT_ALREADY_LINKED: 409,
  ACCOUNT_MISMATCH: 409,
  CONSENT_REQUIRED: 403,
  PAYLOAD_TOO_LARGE: 413,
  SNAPSHOT_REQUIRED: 409,
  REPORTED_RSN_CHANGED: 409,
  INTERNAL: 500,
};

/** Typed callable error: the client reads `details.code`, never the message. */
export function runeDexError(code: RuneDexErrorCode, message: string): HttpsError {
  const details: RuneDexErrorDetails = { code };
  return new HttpsError(HTTPS_CODE[code], message, details);
}

/** Typed error for the plugin REST API; serialised as `{ "error": { "code": ... } }`. */
export class SyncApiError extends Error {
  constructor(
    readonly code: RuneDexErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SyncApiError';
  }

  get status(): number {
    return HTTP_STATUS[this.code];
  }
}
