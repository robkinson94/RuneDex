import { z } from 'zod';

/** Unambiguous alphabet: no 0/O, 1/I/L. */
export const PAIRING_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const PAIRING_CODE_LENGTH = 8;
export const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;

/** Normalises user-typed codes: upper case, spaces and hyphens removed. */
export function normalisePairingCode(code: string): string {
  return code.toUpperCase().replace(/[\s-]/g, '');
}

export const pairingCodeSchema = z
  .string()
  .transform(normalisePairingCode)
  .pipe(
    z
      .string()
      .length(PAIRING_CODE_LENGTH)
      .regex(new RegExp(`^[${PAIRING_CODE_ALPHABET}]+$`), 'Invalid pairing code'),
  );

export const createPairingCodeRequestSchema = z
  .object({ characterId: z.string().min(1).max(128) })
  .strict();
export type CreatePairingCodeRequest = z.infer<typeof createPairingCodeRequestSchema>;

export const createPairingCodeResponseSchema = z.object({
  code: z.string().length(PAIRING_CODE_LENGTH),
  expiresAt: z.iso.datetime(),
});
export type CreatePairingCodeResponse = z.infer<typeof createPairingCodeResponseSchema>;

/** Data categories the player explicitly consents to share (SPEC §8). */
export const syncConsentSchema = z
  .object({
    inventory: z.boolean(),
    equipment: z.boolean(),
    skills: z.boolean(),
    bank: z.boolean(),
    /** Added with quest sync; plugins paired before then send no value, meaning no consent. */
    quests: z.boolean().default(false),
  })
  .strict();
export type SyncConsent = z.infer<typeof syncConsentSchema>;

/** Body of POST /v1/pair, sent by the plugin. */
export const redeemPairingCodeRequestSchema = z
  .object({
    code: pairingCodeSchema,
    installationId: z.string().min(8).max(64),
    pluginVersion: z.string().min(1).max(32),
    consent: syncConsentSchema,
  })
  .strict();
export type RedeemPairingCodeRequest = z.input<typeof redeemPairingCodeRequestSchema>;

export const redeemPairingCodeResponseSchema = z.object({
  deviceId: z.string().min(1),
  /** `<deviceId>.<secret>`; shown once, stored hashed server-side. */
  deviceToken: z.string().min(1),
});
export type RedeemPairingCodeResponse = z.infer<typeof redeemPairingCodeResponseSchema>;

export const revokeDeviceRequestSchema = z
  .object({ deviceId: z.string().min(1).max(128) })
  .strict();
export type RevokeDeviceRequest = z.infer<typeof revokeDeviceRequestSchema>;
