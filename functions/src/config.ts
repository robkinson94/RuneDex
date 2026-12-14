import { defineBoolean, defineSecret, defineString } from 'firebase-functions/params';

/** All functions run in London (SPEC §4). */
export const REGION = 'europe-west2';

/**
 * Conservative defaults applied to every function. Individual functions override these
 * explicitly as they are added (SPEC §10: timeout, concurrency and max instances set per function).
 */
export const DEFAULT_TIMEOUT_SECONDS = 30;
export const DEFAULT_MAX_INSTANCES = 5;
export const DEFAULT_CONCURRENCY = 40;

/** Contact details for provider User-Agents (SPEC §6). Set per project in functions/.env.<alias>. */
export const PROVIDER_CONTACT = defineString('PROVIDER_CONTACT', {
  description: 'Contact URL or address included in the User-Agent sent to external providers',
});

/** App Check enforcement is config-driven until ADR-003 is resolved (SPEC §14). */
export const ENFORCE_APP_CHECK = defineBoolean('ENFORCE_APP_CHECK', { default: false });

export const APP_NAME = 'RuneDex';
export const APP_VERSION = '0.1.0';

/** Free tier allows one character (SPEC §2). Pro limits arrive with entitlements. */
export const FREE_CHARACTER_LIMIT = 1;

/** Per-uid Hiscores import limit: generous for people, tight for scripts. */
export const IMPORT_HISCORES_RATE_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 };

/** HMAC key for accountKey = HMAC-SHA256(accountHash) (SPEC §7). Lives in Secret Manager. */
export const ACCOUNT_KEY_HMAC_SECRET = defineSecret('ACCOUNT_KEY_HMAC_SECRET');

export const CREATE_PAIRING_CODE_RATE_LIMIT = { limit: 5, windowMs: 10 * 60 * 1000 };
/** Per IP; pairing codes are short, so redemption attempts are tightly limited. */
export const REDEEM_PAIRING_CODE_RATE_LIMIT = { limit: 10, windowMs: 10 * 60 * 1000 };
/** Per device; the plugin coalesces updates, so this is far above normal use. */
export const TELEMETRY_RATE_LIMIT = { limit: 60, windowMs: 60 * 1000 };
