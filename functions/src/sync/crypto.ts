import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PAIRING_CODE_ALPHABET, PAIRING_CODE_LENGTH } from '@runedex/contracts';

/** accountKey = HMAC-SHA256(accountHash, secret), hex. The raw hash is never stored (SPEC §7). */
export function accountKeyFor(accountHash: string, secret: string): string {
  if (secret.length < 32) throw new Error('Account key secret is too short');
  return createHmac('sha256', secret).update(accountHash, 'utf8').digest('hex');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generatePairingCode(): string {
  let code = '';
  for (let i = 0; i < PAIRING_CODE_LENGTH; i += 1) {
    code += PAIRING_CODE_ALPHABET[randomInt(PAIRING_CODE_ALPHABET.length)];
  }
  return code;
}

export interface DeviceCredential {
  deviceId: string;
  /** Shown to the plugin once: `<deviceId>.<secret>`. */
  token: string;
  /** Stored server-side instead of the secret. */
  secretHash: string;
}

export function newDeviceCredential(): DeviceCredential {
  const deviceId = randomBytes(12).toString('base64url');
  const secret = randomBytes(32).toString('base64url');
  return { deviceId, token: `${deviceId}.${secret}`, secretHash: sha256Hex(secret) };
}

export interface ParsedDeviceToken {
  deviceId: string;
  secret: string;
}

const TOKEN_PATTERN = /^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{43})$/;

export function parseBearerToken(header: string | undefined): ParsedDeviceToken | null {
  const match = /^Bearer (.+)$/.exec(header ?? '');
  const token = match?.[1] ? TOKEN_PATTERN.exec(match[1]) : null;
  if (!token?.[1] || !token[2]) return null;
  return { deviceId: token[1], secret: token[2] };
}

export function secretMatches(secret: string, expectedHashHex: string): boolean {
  const actual = Buffer.from(sha256Hex(secret), 'hex');
  const expected = Buffer.from(expectedHashHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
