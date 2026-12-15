import { SKILL_KEYS, type SyncConsent } from '@runedex/contracts';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SyncApiError } from '../errors';
import { accountKeyFor } from './crypto';
import { handleIngestTelemetry, type IngestDeps } from './ingest';
import { handleCreatePairingCode, handleRedeemPairingCode, handleRevokeDevice } from './pairing';
import { handleConfirmReportedRsn } from './rsn';

// Runs against the Firestore emulator. Synthetic users, characters and account hashes only.
const PROJECT_ID = 'demo-runedex';
const ALICE = 'synthetic-alice';
const BOB = 'synthetic-bob';
const CHARACTER = 'char-alice';
const HASH_A = '9007199254740993';
const HASH_B = '-4611686018427387904';
const SECRET = 'synthetic-account-key-secret-0123456789abcdef';
const INSTALLATION = 'synthetic-install-1';
const ALL_CONSENT: SyncConsent = {
  inventory: true,
  equipment: true,
  skills: true,
  bank: true,
  quests: true,
};

let now = new Date('2026-12-14T00:00:00.000Z');
const clock = () => now;
const generous = { limit: 1_000, windowMs: 60_000 };
const db = () => getFirestore();
const ingestDeps = (): IngestDeps => ({
  db: db(),
  now: clock,
  accountKeySecret: SECRET,
  rateLimit: generous,
});

let sequence = 1;
let eventCounter = 0;
function envelope(kind: string, payload: object, overrides: object = {}) {
  eventCounter += 1;
  return {
    schemaVersion: 1,
    eventId: `00000000-0000-4000-8000-${String(eventCounter).padStart(12, '0')}`,
    installationId: INSTALLATION,
    accountHash: HASH_A,
    sequence: sequence++,
    observedAt: now.toISOString(),
    kind,
    payload,
    ...overrides,
  };
}

const allSkills = Object.fromEntries(SKILL_KEYS.map((key) => [key, { level: 50, xp: 101_333 }]));
const snapshotPayload = {
  rsn: 'Synth Alice',
  inventory: [{ slot: 0, itemId: 995, quantity: 1_000 }],
  equipment: [{ slot: 3, itemId: 1333, quantity: 1 }],
  skills: allSkills,
};

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('FIRESTORE_EMULATOR_HOST is not set; run via npm run test:emulators');
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function seedCharacter(uid: string, characterId: string, rsn = 'Synth Alice'): Promise<void> {
  await db().doc(`users/${uid}/characters/${characterId}`).set({
    rsn,
    rsnKey: rsn.toLowerCase(),
    rsnHistory: [],
    accountKey: null,
    accountType: 'normal',
    ownershipStatus: 'publicLookup',
    schemaVersion: 1,
  });
}

async function pair(
  uid = ALICE,
  characterId = CHARACTER,
  // Input shape: plugins paired before quest sync omit `quests`.
  consent: Partial<SyncConsent> = ALL_CONSENT,
): Promise<string> {
  const { code } = await handleCreatePairingCode(
    { db: db(), now: clock, rateLimit: generous },
    uid,
    { characterId },
  );
  const { deviceToken } = await handleRedeemPairingCode(
    { db: db(), now: clock, rateLimit: generous, clientKey: 'test-client' },
    { code, installationId: INSTALLATION, pluginVersion: '0.1.0', consent },
  );
  return deviceToken;
}

function send(token: string, body: object) {
  return handleIngestTelemetry(ingestDeps(), {
    authorization: `Bearer ${token}`,
    bodyBytes: JSON.stringify(body).length,
    body,
  });
}

async function expectSyncError(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(SyncApiError);
  expect((error as SyncApiError).code).toBe(code);
}

const stateDoc = () => db().doc(`users/${ALICE}/characters/${CHARACTER}/state/current`).get();
const characterDoc = () => db().doc(`users/${ALICE}/characters/${CHARACTER}`).get();

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT_ID });
});

beforeEach(async () => {
  await clearFirestore();
  now = new Date('2026-12-14T00:00:00.000Z');
  sequence = 1;
  await seedCharacter(ALICE, CHARACTER);
});

describe('pairing (emulator)', () => {
  it('requires sign-in and an owned character', async () => {
    const deps = { db: db(), now: clock, rateLimit: generous };
    await expect(
      handleCreatePairingCode(deps, undefined, { characterId: CHARACTER }),
    ).rejects.toBeInstanceOf(HttpsError);
    await expect(
      handleCreatePairingCode(deps, BOB, { characterId: CHARACTER }),
    ).rejects.toMatchObject({
      details: { code: 'CHARACTER_NOT_FOUND' },
    });
  });

  it('issues a device and consumes the code (no replay)', async () => {
    const deps = { db: db(), now: clock, rateLimit: generous };
    const { code } = await handleCreatePairingCode(deps, ALICE, { characterId: CHARACTER });
    const redeem = () =>
      handleRedeemPairingCode(
        { ...deps, clientKey: 'c' },
        { code, installationId: INSTALLATION, pluginVersion: '0.1.0', consent: ALL_CONSENT },
      );
    const { deviceId } = await redeem();
    expect(
      (await db().doc(`users/${ALICE}/devices/${deviceId}`).get()).get('revokedAt'),
    ).toBeNull();
    const internal = await db().doc(`internalDevices/${deviceId}`).get();
    expect(internal.get('tokenHash')).toMatch(/^[0-9a-f]{64}$/);
    await expectSyncError(redeem(), 'PAIRING_CODE_INVALID');
  });

  it('rejects an expired code', async () => {
    const deps = { db: db(), now: clock, rateLimit: generous };
    const { code } = await handleCreatePairingCode(deps, ALICE, { characterId: CHARACTER });
    now = new Date(now.getTime() + 11 * 60 * 1000);
    await expectSyncError(
      handleRedeemPairingCode(
        { ...deps, clientKey: 'c' },
        { code, installationId: INSTALLATION, pluginVersion: '0.1.0', consent: ALL_CONSENT },
      ),
      'PAIRING_CODE_EXPIRED',
    );
  });

  it('requires consent to at least one category', async () => {
    const deps = { db: db(), now: clock, rateLimit: generous };
    const { code } = await handleCreatePairingCode(deps, ALICE, { characterId: CHARACTER });
    await expectSyncError(
      handleRedeemPairingCode(
        { ...deps, clientKey: 'c' },
        {
          code,
          installationId: INSTALLATION,
          pluginVersion: '0.1.0',
          consent: { inventory: false, equipment: false, skills: false, bank: false },
        },
      ),
      'CONSENT_REQUIRED',
    );
  });
});

describe('telemetry ingestion (emulator, SPEC §8 acceptance)', () => {
  it('binds the account on the first snapshot and stores live state', async () => {
    const token = await pair();
    await expect(send(token, envelope('snapshot', snapshotPayload))).resolves.toMatchObject({
      status: 'accepted',
    });

    const character = await characterDoc();
    expect(character.get('ownershipStatus')).toBe('paired');
    expect(character.get('accountKey')).toBe(accountKeyFor(HASH_A, SECRET));
    expect(
      (
        await db()
          .doc(`accountKeys/${accountKeyFor(HASH_A, SECRET)}`)
          .get()
      ).get('uid'),
    ).toBe(ALICE);

    const state = await stateDoc();
    expect(state.get('source')).toBe('runelite');
    expect(state.get('connectionStatus')).toBe('online');
    expect(state.get('inventory')).toEqual(snapshotPayload.inventory);
    expect(state.get('equipment')).toEqual(snapshotPayload.equipment);
    expect(state.get('skills.attack')).toEqual({ rank: null, level: 50, xp: 101_333 });
    expect(state.get('overall')).toEqual({ rank: null, level: 50 * 24, xp: 101_333 * 24 });
    expect(state.get('session.startXp.attack')).toBe(101_333);
    expect((state.get('session.startedAt') as Timestamp).toDate()).toEqual(now);
  });

  it('applies inventory, equipment and skill changes', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    await send(token, envelope('equipment', { slots: [] }));
    await send(
      token,
      envelope('inventory', {
        slots: [{ slot: 5, itemId: 1333, quantity: 1, name: 'Rune scimitar' }],
      }),
    );
    await send(token, envelope('skills', { skills: { attack: { level: 51, xp: 111_945 } } }));

    const state = await stateDoc();
    expect(state.get('equipment')).toEqual([]);
    expect(state.get('inventory')).toEqual([
      { slot: 5, itemId: 1333, quantity: 1, name: 'Rune scimitar' },
    ]);
    expect(state.get('skills.attack')).toEqual({ rank: null, level: 51, xp: 111_945 });
    expect(state.get('skills.defence')).toEqual({ rank: null, level: 50, xp: 101_333 });
    // Totals follow every skill update; the session baseline does not move.
    expect(state.get('overall')).toEqual({
      rank: null,
      level: 50 * 23 + 51,
      xp: 101_333 * 23 + 111_945,
    });
    expect(state.get('session.startXp.attack')).toBe(101_333);
  });

  it('ignores retries and out-of-order messages (no duplicate data)', async () => {
    const token = await pair();
    const first = envelope('snapshot', snapshotPayload);
    await send(token, first);
    const newer = envelope('inventory', { slots: [] });
    await send(token, newer);

    await expect(send(token, first)).resolves.toMatchObject({ status: 'duplicate' });
    const stale = {
      ...envelope('inventory', { slots: [{ slot: 0, itemId: 1, quantity: 1 }] }),
      sequence: 1,
    };
    await expect(send(token, stale)).resolves.toMatchObject({ status: 'duplicate' });
    expect((await stateDoc()).get('inventory')).toEqual([]);
  });

  it('requires a snapshot before partial updates', async () => {
    const token = await pair();
    await expectSyncError(send(token, envelope('inventory', { slots: [] })), 'SNAPSHOT_REQUIRED');
  });

  it('marks the character offline on logout', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    now = new Date(now.getTime() + 30_000);
    await send(token, envelope('logout', {}));
    const state = await stateDoc();
    expect(state.get('connectionStatus')).toBe('offline');
    expect((state.get('lastHeartbeatAt') as Timestamp).toDate()).toEqual(now);
  });

  it('blocks uploads after revocation', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    const deviceId = token.split('.')[0] ?? '';
    await handleRevokeDevice({ db: db() }, ALICE, { deviceId });
    await expectSyncError(send(token, envelope('heartbeat', {})), 'DEVICE_REVOKED');
  });

  it('only the owner can revoke a device', async () => {
    const token = await pair();
    const deviceId = token.split('.')[0] ?? '';
    await expect(handleRevokeDevice({ db: db() }, BOB, { deviceId })).rejects.toBeInstanceOf(
      HttpsError,
    );
  });

  it('rejects a different game account instead of overwriting (ACCOUNT_MISMATCH)', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    await expectSyncError(
      send(token, envelope('snapshot', snapshotPayload, { accountHash: HASH_B })),
      'ACCOUNT_MISMATCH',
    );
    expect((await characterDoc()).get('accountKey')).toBe(accountKeyFor(HASH_A, SECRET));
  });

  it('rejects an account already linked to another RuneDex user (ACCOUNT_ALREADY_LINKED)', async () => {
    const aliceToken = await pair();
    await send(aliceToken, envelope('snapshot', snapshotPayload));

    await seedCharacter(BOB, 'char-bob', 'Synth Bob');
    const bobToken = await pair(BOB, 'char-bob');
    await expectSyncError(
      send(bobToken, envelope('snapshot', snapshotPayload)),
      'ACCOUNT_ALREADY_LINKED',
    );
    expect(
      (await db().doc('users/synthetic-bob/characters/char-bob').get()).get('ownershipStatus'),
    ).toBe('publicLookup');
  });

  it('enforces consent per category', async () => {
    const token = await pair(ALICE, CHARACTER, {
      inventory: true,
      equipment: true,
      skills: true,
      bank: false,
    });
    await send(token, envelope('snapshot', snapshotPayload));
    await expectSyncError(
      send(token, envelope('bank', { slots: [{ slot: 0, itemId: 995, quantity: 1 }] })),
      'CONSENT_REQUIRED',
    );
  });

  it('stores reported quest states with wiki titles, replacing the previous report', async () => {
    const token = await pair();
    const progressDoc = () =>
      db().doc(`users/${ALICE}/characters/${CHARACTER}/progress/current`).get();
    await send(
      token,
      envelope('quests', {
        quests: [
          { name: 'Synthetic Quest', state: 'finished' },
          { name: 'Recipe for Disaster - Evil Dave', state: 'inProgress' },
        ],
      }),
    );
    const progress = await progressDoc();
    expect(progress.get('quests')).toEqual([
      { title: 'Synthetic Quest', state: 'finished' },
      { title: 'Recipe for Disaster/Freeing Evil Dave', state: 'inProgress' },
    ]);
    expect(progress.get('source')).toBe('runelite');

    await send(
      token,
      envelope('quests', { quests: [{ name: 'Synthetic Quest', state: 'finished' }] }),
    );
    expect((await progressDoc()).get('quests')).toEqual([
      { title: 'Synthetic Quest', state: 'finished' },
    ]);
  });

  it('requires quest consent, which older pairings did not give', async () => {
    const token = await pair(ALICE, CHARACTER, {
      inventory: true,
      equipment: true,
      skills: true,
      bank: true,
    });
    await expectSyncError(
      send(token, envelope('quests', { quests: [{ name: 'Synthetic Quest', state: 'finished' }] })),
      'CONSENT_REQUIRED',
    );
  });

  it('records a changed RSN for confirmation without applying it', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', { ...snapshotPayload, rsn: 'Renamed Syn' }));
    const character = await characterDoc();
    expect(character.get('rsn')).toBe('Synth Alice');
    expect(character.get('reportedRsn')).toBe('Renamed Syn');
  });

  it('stores a reported RSN with plain spaces', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', { ...snapshotPayload, rsn: 'Renamed\u00a0Syn' }));
    expect((await characterDoc()).get('reportedRsn')).toBe('Renamed Syn');
  });

  it('clears the reported RSN when RuneLite reports the stored name again', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', { ...snapshotPayload, rsn: 'Renamed Syn' }));
    await send(token, envelope('snapshot', snapshotPayload));
    expect((await characterDoc()).get('reportedRsn')).toBeNull();
  });
  it('aggregates the bank by item', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    await send(
      token,
      envelope('bank', {
        slots: [
          { slot: 0, itemId: 995, quantity: 10 },
          { slot: 1, itemId: 995, quantity: 5 },
          { slot: 2, itemId: 1333, quantity: 1 },
        ],
      }),
    );
    const bank = await db().doc(`users/${ALICE}/characters/${CHARACTER}/bank/current`).get();
    expect(bank.get('items')).toEqual([
      { itemId: 995, quantity: 15 },
      { itemId: 1333, quantity: 1 },
    ]);
  });

  it('rejects bad tokens and oversized bodies', async () => {
    const token = await pair();
    const body = envelope('heartbeat', {});
    await expectSyncError(
      handleIngestTelemetry(ingestDeps(), { authorization: undefined, bodyBytes: 10, body }),
      'UNAUTHENTICATED',
    );
    const forged = `${token.split('.')[0]}.${'A'.repeat(43)}`;
    await expectSyncError(send(forged, body), 'UNAUTHENTICATED');
    await expectSyncError(
      handleIngestTelemetry(ingestDeps(), {
        authorization: `Bearer ${token}`,
        bodyBytes: 300_000,
        body,
      }),
      'PAYLOAD_TOO_LARGE',
    );
  });

  it('never stores the raw account hash anywhere', async () => {
    const token = await pair();
    await send(token, envelope('snapshot', snapshotPayload));
    const collections = ['users', 'accountKeys', 'internalDevices', 'pairingCodes', 'rateLimits'];
    const dump: unknown[] = [];
    for (const name of collections) {
      const docs = await db().collectionGroup(name).get();
      dump.push(...docs.docs.map((doc) => ({ id: doc.id, data: doc.data() })));
    }
    for (const sub of ['characters', 'state', 'devices']) {
      const docs = await db().collectionGroup(sub).get();
      dump.push(...docs.docs.map((doc) => ({ id: doc.id, data: doc.data() })));
    }
    expect(JSON.stringify(dump)).not.toContain(HASH_A);
  });
});

describe('confirming a reported RSN (emulator)', () => {
  const confirmDeps = () => ({ db: db(), now: clock });

  async function reportRename(rsn = 'Renamed Syn'): Promise<void> {
    const token = await pair();
    await send(token, envelope('snapshot', { ...snapshotPayload, rsn }));
  }

  it('applies the reported name and records the old one in history', async () => {
    await reportRename();
    const result = await handleConfirmReportedRsn(confirmDeps(), ALICE, {
      characterId: CHARACTER,
      rsn: 'renamed syn',
    });
    expect(result.rsn).toBe('Renamed Syn');
    const character = await characterDoc();
    expect(character.get('rsn')).toBe('Renamed Syn');
    expect(character.get('rsnKey')).toBe('renamed syn');
    expect(character.get('reportedRsn')).toBeNull();
    expect(character.get('rsnHistory')).toHaveLength(1);
    expect(character.get('rsnHistory')[0].rsn).toBe('Synth Alice');
  });

  it('refuses a name that differs from the latest report', async () => {
    await reportRename('Newest Syn');
    await expect(
      handleConfirmReportedRsn(confirmDeps(), ALICE, {
        characterId: CHARACTER,
        rsn: 'Renamed Syn',
      }),
    ).rejects.toMatchObject({ details: { code: 'REPORTED_RSN_CHANGED' } });
    expect((await characterDoc()).get('rsn')).toBe('Synth Alice');
  });

  it('refuses when nothing has been reported', async () => {
    await expect(
      handleConfirmReportedRsn(confirmDeps(), ALICE, {
        characterId: CHARACTER,
        rsn: 'Renamed Syn',
      }),
    ).rejects.toMatchObject({ details: { code: 'REPORTED_RSN_CHANGED' } });
  });

  it('requires sign-in, a valid request and an owned character', async () => {
    await reportRename();
    await expect(
      handleConfirmReportedRsn(confirmDeps(), undefined, {
        characterId: CHARACTER,
        rsn: 'Renamed Syn',
      }),
    ).rejects.toMatchObject({ details: { code: 'UNAUTHENTICATED' } });
    await expect(
      handleConfirmReportedRsn(confirmDeps(), ALICE, { characterId: CHARACTER, rsn: 'Bad!Name' }),
    ).rejects.toMatchObject({ details: { code: 'INVALID_ARGUMENT' } });
    await expect(
      handleConfirmReportedRsn(confirmDeps(), BOB, { characterId: CHARACTER, rsn: 'Renamed Syn' }),
    ).rejects.toMatchObject({ details: { code: 'CHARACTER_NOT_FOUND' } });
    expect((await characterDoc()).get('rsn')).toBe('Synth Alice');
  });
});
