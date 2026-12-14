import {
  FIRESTORE_SCHEMA_VERSION,
  PAIRING_CODE_TTL_MS,
  createPairingCodeRequestSchema,
  redeemPairingCodeRequestSchema,
  revokeDeviceRequestSchema,
  type CreatePairingCodeResponse,
  type RedeemPairingCodeResponse,
} from '@runedex/contracts';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { SyncApiError, runeDexError } from '../errors';
import { consumeRateLimit, type RateLimitOptions } from '../rateLimit';
import { generatePairingCode, newDeviceCredential, sha256Hex } from './crypto';

export interface PairingDeps {
  db: Firestore;
  now: () => Date;
  rateLimit: RateLimitOptions;
}

/**
 * Creates a short-lived, single-use pairing code for one of the caller's characters (SPEC §8).
 * Only a hash of the code is stored; the code itself is returned once to the app.
 */
export async function handleCreatePairingCode(
  deps: PairingDeps,
  uid: string | undefined,
  data: unknown,
): Promise<CreatePairingCodeResponse> {
  if (!uid) throw runeDexError('UNAUTHENTICATED', 'Sign in to pair RuneLite');
  const request = createPairingCodeRequestSchema.safeParse(data);
  if (!request.success)
    throw runeDexError('INVALID_ARGUMENT', 'Request did not match the contract');

  const { db } = deps;
  const now = deps.now();
  if (!(await consumeRateLimit(db, `createPairingCode_${uid}`, deps.rateLimit, now))) {
    throw runeDexError('RATE_LIMITED', 'Too many pairing codes; try again shortly');
  }

  const character = await db.doc(`users/${uid}/characters/${request.data.characterId}`).get();
  if (!character.exists) throw runeDexError('CHARACTER_NOT_FOUND', 'Character not found');

  const code = generatePairingCode();
  const expiresAt = Timestamp.fromMillis(now.getTime() + PAIRING_CODE_TTL_MS);
  await db.doc(`pairingCodes/${sha256Hex(code)}`).create({
    uid,
    characterId: request.data.characterId,
    expiresAt,
    createdAt: FieldValue.serverTimestamp(),
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });
  return { code, expiresAt: expiresAt.toDate().toISOString() };
}

export interface RedeemDeps extends PairingDeps {
  /** Stable, non-reversible key for the caller's IP (raw IPs are never stored). */
  clientKey: string;
}

/**
 * Atomically redeems a pairing code and issues a scoped, revocable device credential.
 * Called by the plugin, which has no Firebase identity; the code is the proof of intent.
 */
export async function handleRedeemPairingCode(
  deps: RedeemDeps,
  body: unknown,
): Promise<RedeemPairingCodeResponse> {
  const { db } = deps;
  const now = deps.now();
  if (!(await consumeRateLimit(db, `redeem_${deps.clientKey}`, deps.rateLimit, now))) {
    throw new SyncApiError('RATE_LIMITED', 'Too many pairing attempts');
  }

  const request = redeemPairingCodeRequestSchema.safeParse(body);
  if (!request.success) throw new SyncApiError('INVALID_ARGUMENT', 'Invalid pairing request');
  const { code, installationId, pluginVersion, consent } = request.data;
  if (!Object.values(consent).some(Boolean)) {
    throw new SyncApiError('CONSENT_REQUIRED', 'Choose at least one data category to share');
  }

  const credential = newDeviceCredential();
  const codeRef = db.doc(`pairingCodes/${sha256Hex(code)}`);

  const outcome = await db.runTransaction(async (transaction): Promise<'created' | 'expired'> => {
    const pairing = await transaction.get(codeRef);
    if (!pairing.exists) throw new SyncApiError('PAIRING_CODE_INVALID', 'Unknown pairing code');

    // Single use: the code is consumed whether or not it has expired.
    transaction.delete(codeRef);
    const expiresAt = pairing.get('expiresAt') as Timestamp;
    if (expiresAt.toMillis() <= now.getTime()) return 'expired';

    const uid = pairing.get('uid') as string;
    const characterId = pairing.get('characterId') as string;
    transaction.create(db.doc(`internalDevices/${credential.deviceId}`), {
      uid,
      characterId,
      installationId,
      pluginVersion,
      consent,
      tokenHash: credential.secretHash,
      lastSequence: 0,
      revokedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    });
    transaction.create(db.doc(`users/${uid}/devices/${credential.deviceId}`), {
      label: 'RuneLite',
      characterId,
      consent,
      lastSeenAt: null,
      revokedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    });
    return 'created';
  });

  if (outcome === 'expired') throw new SyncApiError('PAIRING_CODE_EXPIRED', 'Pairing code expired');

  return { deviceId: credential.deviceId, deviceToken: credential.token };
}

export interface RevokeDeps {
  db: Firestore;
}

/** Revokes one of the caller's devices; the plugin's next upload is rejected (SPEC §8). */
export async function handleRevokeDevice(
  deps: RevokeDeps,
  uid: string | undefined,
  data: unknown,
): Promise<{ revoked: true }> {
  if (!uid) throw runeDexError('UNAUTHENTICATED', 'Sign in to manage devices');
  const request = revokeDeviceRequestSchema.safeParse(data);
  if (!request.success)
    throw runeDexError('INVALID_ARGUMENT', 'Request did not match the contract');

  const { db } = deps;
  const userDeviceRef = db.doc(`users/${uid}/devices/${request.data.deviceId}`);
  const internalRef = db.doc(`internalDevices/${request.data.deviceId}`);
  await db.runTransaction(async (transaction) => {
    const [userDevice, internal] = await Promise.all([
      transaction.get(userDeviceRef),
      transaction.get(internalRef),
    ]);
    if (!userDevice.exists || !internal.exists || internal.get('uid') !== uid) {
      throw runeDexError('INVALID_ARGUMENT', 'Device not found');
    }
    const revokedAt = FieldValue.serverTimestamp();
    transaction.update(userDeviceRef, { revokedAt });
    transaction.update(internalRef, { revokedAt });
  });
  return { revoked: true };
}
