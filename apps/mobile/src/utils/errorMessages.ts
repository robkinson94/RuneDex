import { runeDexErrorDetailsSchema, type RuneDexErrorCode } from '@runedex/contracts';

const CALLABLE_MESSAGES: Record<RuneDexErrorCode, string> = {
  INVALID_ARGUMENT: 'Check the details you entered and try again.',
  UNAUTHENTICATED: 'Please sign in again.',
  RATE_LIMITED: 'That was a lot of lookups. Please wait a few minutes and try again.',
  PLAYER_NOT_FOUND:
    'We could not find that name on the Hiscores. Check the spelling, or update it if you have changed your name.',
  PROVIDER_UNAVAILABLE: 'The Hiscores are not responding right now. Please try again shortly.',
  PROVIDER_SCHEMA_CHANGED:
    'The Hiscores changed format and we cannot read them yet. We are looking into it.',
  CHARACTER_NOT_FOUND: 'That character no longer exists.',
  CHARACTER_LIMIT_REACHED: 'You can track one character on the free plan.',
  RSN_CHANGE_REQUIRES_CONFIRMATION:
    'Name changes for synced characters are confirmed through RuneLite.',
  PAIRING_CODE_INVALID: 'That pairing code was not recognised. Create a new one and try again.',
  PAIRING_CODE_EXPIRED: 'That pairing code has expired. Create a new one and try again.',
  DEVICE_REVOKED: 'This device has been disconnected.',
  ACCOUNT_ALREADY_LINKED:
    'That game account is already linked to another RuneDex account or character. Unlink it there first.',
  ACCOUNT_MISMATCH:
    'A different game account is logged in to RuneLite. Pair that account as its own character.',
  CONSENT_REQUIRED: 'Sharing for that data has not been turned on in the RuneLite plugin.',
  PAYLOAD_TOO_LARGE: 'That update was too large to sync.',
  SNAPSHOT_REQUIRED: 'Waiting for a full update from RuneLite.',
  REPORTED_RSN_CHANGED:
    'RuneLite has since reported a different name. Check the new name and confirm again.',
  INTERNAL: 'Something went wrong on our side. Please try again.',
};

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/email-already-in-use': 'An account with that email already exists. Try signing in.',
  'auth/weak-password': 'Choose a stronger password (at least 8 characters).',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'You appear to be offline. Check your connection.',
  'auth/operation-not-allowed': 'Email sign-in is not available yet.',
};

const FALLBACK = 'Something went wrong. Please try again.';

interface ErrorLike {
  code?: unknown;
  details?: unknown;
}

/** User-facing copy for callable and auth errors. Never shows raw server messages. */
export function messageForError(error: unknown): string {
  if (typeof error !== 'object' || error === null) return FALLBACK;
  const { code, details } = error as ErrorLike;

  const parsed = runeDexErrorDetailsSchema.safeParse(details);
  if (parsed.success) return CALLABLE_MESSAGES[parsed.data.code];

  if (typeof code === 'string') {
    if (code in AUTH_MESSAGES) return AUTH_MESSAGES[code] as string;
    if (code === 'functions/unavailable' || code === 'functions/deadline-exceeded') {
      return 'You appear to be offline, or the service is busy. Please try again.';
    }
  }
  return FALLBACK;
}

/** The RuneDex error code carried by a callable error, if any. */
export function errorCode(error: unknown): RuneDexErrorCode | null {
  if (typeof error !== 'object' || error === null) return null;
  const parsed = runeDexErrorDetailsSchema.safeParse((error as ErrorLike).details);
  return parsed.success ? parsed.data.code : null;
}
