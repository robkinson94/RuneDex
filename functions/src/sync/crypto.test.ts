import { PAIRING_CODE_ALPHABET, PAIRING_CODE_LENGTH } from '@runedex/contracts';
import { describe, expect, it } from 'vitest';
import {
  accountKeyFor,
  generatePairingCode,
  newDeviceCredential,
  parseBearerToken,
  secretMatches,
} from './crypto';

const SECRET = 'synthetic-test-secret-that-is-long-enough-123';

describe('accountKeyFor', () => {
  it('is deterministic per secret and never contains the raw hash', () => {
    const key = accountKeyFor('9007199254740993', SECRET);
    expect(key).toBe(accountKeyFor('9007199254740993', SECRET));
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain('9007199254740993');
    expect(accountKeyFor('9007199254740993', `${SECRET}x`)).not.toBe(key);
  });

  it('distinguishes hashes that collide as JavaScript numbers', () => {
    // 2^53 + 1 and 2^53 are equal as numbers but must be different accounts.
    expect(accountKeyFor('9007199254740993', SECRET)).not.toBe(
      accountKeyFor('9007199254740992', SECRET),
    );
  });

  it('refuses a weak secret', () => {
    expect(() => accountKeyFor('1', 'short')).toThrow();
  });
});

describe('pairing codes', () => {
  it('uses only the unambiguous alphabet', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generatePairingCode();
      expect(code).toHaveLength(PAIRING_CODE_LENGTH);
      expect([...code].every((c) => PAIRING_CODE_ALPHABET.includes(c))).toBe(true);
    }
  });
});

describe('device credentials', () => {
  it('round-trips through a bearer header and verifies against the stored hash', () => {
    const credential = newDeviceCredential();
    const parsed = parseBearerToken(`Bearer ${credential.token}`);
    expect(parsed?.deviceId).toBe(credential.deviceId);
    expect(secretMatches(parsed?.secret ?? '', credential.secretHash)).toBe(true);
    expect(secretMatches('wrong', credential.secretHash)).toBe(false);
  });

  it.each([undefined, '', 'Basic abc', 'Bearer nodot', 'Bearer a.b'])('rejects %s', (header) => {
    expect(parseBearerToken(header)).toBeNull();
  });
});
