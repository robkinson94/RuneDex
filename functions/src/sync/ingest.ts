import {
  FIRESTORE_SCHEMA_VERSION,
  MAX_TELEMETRY_BYTES,
  SKILL_KEYS,
  normaliseRsn,
  questTitleForRuneLiteName,
  telemetryEnvelopeSchema,
  type HiscoresSkill,
  type ItemSlot,
  type SkillKey,
  type SyncConsent,
  type TelemetryEnvelope,
  type TelemetryResponse,
  type TelemetrySkill,
} from '@runedex/contracts';
import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { SyncApiError } from '../errors';
import { consumeRateLimit, type RateLimitOptions } from '../rateLimit';
import { accountKeyFor, parseBearerToken, secretMatches } from './crypto';

export interface IngestDeps {
  db: Firestore;
  now: () => Date;
  accountKeySecret: string;
  rateLimit: RateLimitOptions;
}

export interface IngestRequest {
  authorization: string | undefined;
  /** Raw body size in bytes, checked before parsing. */
  bodyBytes: number;
  body: unknown;
}

export interface IngestResult extends TelemetryResponse {
  /** For structured logs only (never logged: account hash, RSN, payloads). */
  uid: string;
  deviceId: string;
  kind: TelemetryEnvelope['kind'];
}

/** Hiscores-shaped skills (rank unknown) so the app renders both sources the same way. */
function toStateSkills(
  skills: Partial<Record<SkillKey, TelemetrySkill>>,
): Record<string, HiscoresSkill> {
  const result: Record<string, HiscoresSkill> = {};
  for (const [key, skill] of Object.entries(skills)) {
    if (skill) result[key] = { rank: null, level: skill.level, xp: skill.xp };
  }
  return result;
}

/** Total level and XP are only meaningful when every skill is known. */
function overallFor(skills: Partial<Record<SkillKey, TelemetrySkill>>) {
  const known = SKILL_KEYS.map((key) => skills[key]);
  if (known.some((skill) => skill === undefined)) return { rank: null, level: null, xp: null };
  return {
    rank: null,
    level: known.reduce((sum, skill) => sum + (skill?.level ?? 0), 0),
    xp: known.reduce((sum, skill) => sum + (skill?.xp ?? 0), 0),
  };
}

function overallFromStateSkills(skills: Record<string, HiscoresSkill>) {
  const known = SKILL_KEYS.map((key) => skills[key]);
  if (known.some((skill) => skill?.level == null || skill.xp == null)) {
    return { rank: null, level: null, xp: null };
  }
  return {
    rank: null,
    level: known.reduce((sum, skill) => sum + (skill?.level ?? 0), 0),
    xp: known.reduce((sum, skill) => sum + (skill?.xp ?? 0), 0),
  };
}

function sessionStartXp(skills: Partial<Record<SkillKey, TelemetrySkill>>): Record<string, number> {
  const startXp: Record<string, number> = {};
  for (const [key, skill] of Object.entries(skills)) {
    if (skill) startXp[key] = skill.xp;
  }
  return startXp;
}

function requireConsent(consent: SyncConsent, envelope: TelemetryEnvelope): void {
  const denied = (category: keyof SyncConsent) => {
    if (!consent[category]) {
      throw new SyncApiError('CONSENT_REQUIRED', `${category} sharing was not consented`);
    }
  };
  switch (envelope.kind) {
    case 'snapshot':
      if (envelope.payload.inventory.length > 0) denied('inventory');
      if (envelope.payload.equipment.length > 0) denied('equipment');
      if (Object.keys(envelope.payload.skills).length > 0) denied('skills');
      return;
    case 'inventory':
    case 'equipment':
    case 'skills':
    case 'bank':
    case 'quests':
      denied(envelope.kind);
      return;
    case 'heartbeat':
    case 'logout':
      return;
  }
}

/** Bank items aggregated by item ID; slot positions are not useful to RuneDex. */
interface BankItem {
  itemId: number;
  quantity: number;
  name?: string;
}

/** Bank items aggregated by item ID (slot positions are not useful), keeping any client name. */
function aggregateBank(slots: ItemSlot[]): BankItem[] {
  const items = new Map<number, BankItem>();
  for (const slot of slots) {
    const existing = items.get(slot.itemId);
    if (existing) {
      existing.quantity += slot.quantity;
    } else {
      // Conditional spread: Firestore writes never contain undefined.
      items.set(slot.itemId, {
        itemId: slot.itemId,
        quantity: slot.quantity,
        ...(slot.name && { name: slot.name }),
      });
    }
  }
  return [...items.values()];
}

/**
 * POST /v1/telemetry (SPEC §8). The server derives uid and character from the device credential,
 * never from the payload. The raw account hash is HMACed immediately and never stored or logged.
 */
export async function handleIngestTelemetry(
  deps: IngestDeps,
  request: IngestRequest,
): Promise<IngestResult> {
  const { db } = deps;
  const token = parseBearerToken(request.authorization);
  if (!token) throw new SyncApiError('UNAUTHENTICATED', 'Missing or malformed device token');
  if (request.bodyBytes > MAX_TELEMETRY_BYTES) {
    throw new SyncApiError('PAYLOAD_TOO_LARGE', 'Telemetry body too large');
  }

  const deviceRef = db.doc(`internalDevices/${token.deviceId}`);
  const device = await deviceRef.get();
  if (!device.exists || !secretMatches(token.secret, device.get('tokenHash') as string)) {
    throw new SyncApiError('UNAUTHENTICATED', 'Unknown device');
  }
  if (device.get('revokedAt')) throw new SyncApiError('DEVICE_REVOKED', 'Device has been revoked');

  const parsed = telemetryEnvelopeSchema.safeParse(request.body);
  if (!parsed.success)
    throw new SyncApiError('INVALID_ARGUMENT', 'Telemetry did not match the contract');
  const envelope = parsed.data;
  if (envelope.installationId !== device.get('installationId')) {
    throw new SyncApiError('UNAUTHENTICATED', 'Installation does not match this device');
  }
  requireConsent(device.get('consent') as SyncConsent, envelope);

  const now = deps.now();
  if (!(await consumeRateLimit(db, `telemetry_${token.deviceId}`, deps.rateLimit, now))) {
    throw new SyncApiError('RATE_LIMITED', 'Too many telemetry requests');
  }

  const uid = device.get('uid') as string;
  const characterId = device.get('characterId') as string;
  const accountKey = accountKeyFor(envelope.accountHash, deps.accountKeySecret);
  const receivedAt = Timestamp.fromDate(now);
  const characterRef = db.doc(`users/${uid}/characters/${characterId}`);
  const stateRef = characterRef.collection('state').doc('current');

  const status = await db.runTransaction(
    async (transaction): Promise<TelemetryResponse['status']> => {
      const [freshDevice, character, state] = await Promise.all([
        transaction.get(deviceRef),
        transaction.get(characterRef),
        transaction.get(stateRef),
      ]);
      if (freshDevice.get('revokedAt'))
        throw new SyncApiError('DEVICE_REVOKED', 'Device has been revoked');
      if (!character.exists)
        throw new SyncApiError('CHARACTER_NOT_FOUND', 'Character no longer exists');

      // Retries and out-of-order deliveries never overwrite newer state.
      if (envelope.sequence <= (freshDevice.get('lastSequence') as number)) return 'duplicate';

      // Partial updates apply only on top of a RuneLite snapshot, never onto Hiscores data.
      const isDelta =
        envelope.kind === 'inventory' ||
        envelope.kind === 'equipment' ||
        envelope.kind === 'skills';
      if (isDelta && state.get('source') !== 'runelite') {
        throw new SyncApiError('SNAPSHOT_REQUIRED', 'Send a snapshot before partial updates');
      }

      const boundKey = character.get('accountKey') as string | null;
      const characterUpdate: DocumentData = {
        lastSyncAt: receivedAt,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (boundKey === null) {
        const keyRef = db.doc(`accountKeys/${accountKey}`);
        const existing = await transaction.get(keyRef);
        if (
          existing.exists &&
          (existing.get('uid') !== uid || existing.get('characterId') !== characterId)
        ) {
          throw new SyncApiError('ACCOUNT_ALREADY_LINKED', 'This game account is linked elsewhere');
        }
        if (!existing.exists) {
          transaction.create(keyRef, {
            uid,
            characterId,
            boundAt: FieldValue.serverTimestamp(),
            schemaVersion: FIRESTORE_SCHEMA_VERSION,
          });
        }
        characterUpdate.accountKey = accountKey;
        characterUpdate.ownershipStatus = 'paired';
      } else if (boundKey !== accountKey) {
        throw new SyncApiError('ACCOUNT_MISMATCH', 'A different game account is logged in');
      }

      switch (envelope.kind) {
        case 'snapshot': {
          const consent = freshDevice.get('consent') as SyncConsent;
          const { rsn, inventory, equipment, skills } = envelope.payload;
          transaction.set(stateRef, {
            source: 'runelite',
            observedAt: receivedAt,
            overall: consent.skills ? overallFor(skills) : { rank: null, level: null, xp: null },
            skills: consent.skills ? toStateSkills(skills) : {},
            inventory: consent.inventory ? inventory : null,
            equipment: consent.equipment ? equipment : null,
            connectionStatus: 'online',
            lastHeartbeatAt: receivedAt,
            // Each login snapshot starts a new session baseline for "XP gained this session".
            session: consent.skills
              ? { startedAt: receivedAt, startXp: sessionStartXp(skills) }
              : null,
            updatedAt: FieldValue.serverTimestamp(),
            schemaVersion: FIRESTORE_SCHEMA_VERSION,
          });
          // A different RSN is recorded for the user to confirm, never applied silently (SPEC §7).
          // The client can report spaces as non-breaking spaces; store the plain form.
          const reportedRsn = rsn.replace(/\u00a0/g, ' ').trim();
          if (normaliseRsn(reportedRsn) !== character.get('rsnKey')) {
            characterUpdate.reportedRsn = reportedRsn;
          } else if (character.get('reportedRsn')) {
            // Back to the stored name (for example, a name change was reverted): nothing to confirm.
            characterUpdate.reportedRsn = null;
          }
          break;
        }
        case 'inventory':
        case 'equipment':
          transaction.set(
            stateRef,
            {
              [envelope.kind]: envelope.payload.slots,
              observedAt: receivedAt,
              lastHeartbeatAt: receivedAt,
              connectionStatus: 'online',
            },
            { merge: true },
          );
          break;
        case 'skills': {
          const update: DocumentData = {
            observedAt: receivedAt,
            lastHeartbeatAt: receivedAt,
            connectionStatus: 'online',
          };
          const changed = toStateSkills(envelope.payload.skills);
          for (const [key, skill] of Object.entries(changed)) {
            update[`skills.${key}`] = skill;
          }
          // Keep total level and XP in step with every update, not just the login snapshot.
          const current = (state.get('skills') as Record<string, HiscoresSkill> | undefined) ?? {};
          update.overall = overallFromStateSkills({ ...current, ...changed });
          // update() rather than set(merge) so dotted paths are treated as field paths.
          transaction.update(stateRef, update);
          break;
        }
        case 'bank':
          transaction.set(characterRef.collection('bank').doc('current'), {
            items: aggregateBank(envelope.payload.slots),
            occupiedSlots: envelope.payload.slots.length,
            completeness: 'observed',
            observedAt: receivedAt,
            schemaVersion: FIRESTORE_SCHEMA_VERSION,
          });
          transaction.set(
            stateRef,
            { lastHeartbeatAt: receivedAt, connectionStatus: 'online' },
            { merge: true },
          );
          break;
        case 'quests':
          // The full list each time, so the stored progress is exactly what the game reported.
          transaction.set(characterRef.collection('progress').doc('current'), {
            quests: envelope.payload.quests.map(({ name, state: questState }) => ({
              title: questTitleForRuneLiteName(name),
              state: questState,
            })),
            source: 'runelite',
            observedAt: receivedAt,
            updatedAt: FieldValue.serverTimestamp(),
            schemaVersion: FIRESTORE_SCHEMA_VERSION,
          });
          transaction.set(
            stateRef,
            { lastHeartbeatAt: receivedAt, connectionStatus: 'online' },
            { merge: true },
          );
          break;
        case 'heartbeat':
          transaction.set(
            stateRef,
            { lastHeartbeatAt: receivedAt, connectionStatus: 'online' },
            { merge: true },
          );
          break;
        case 'logout':
          transaction.set(
            stateRef,
            { connectionStatus: 'offline', lastHeartbeatAt: receivedAt },
            { merge: true },
          );
          break;
      }

      transaction.update(characterRef, characterUpdate);
      transaction.update(deviceRef, { lastSequence: envelope.sequence, lastSeenAt: receivedAt });
      transaction.update(db.doc(`users/${uid}/devices/${token.deviceId}`), {
        lastSeenAt: receivedAt,
      });
      return 'accepted';
    },
  );

  return { status, uid, deviceId: token.deviceId, kind: envelope.kind };
}
