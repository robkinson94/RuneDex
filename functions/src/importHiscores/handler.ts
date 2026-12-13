import {
  FIRESTORE_SCHEMA_VERSION,
  RSN_HISTORY_LIMIT,
  importHiscoresRequestSchema,
  normaliseRsn,
  type ImportHiscoresResponse,
  type ParsedImportHiscoresRequest,
} from '@runedex/contracts';
import {
  isProviderError,
  type HiscoresClient,
  type HiscoresLookupResult,
} from '@runedex/providers';
import {
  FieldValue,
  Timestamp,
  type DocumentReference,
  type Firestore,
} from 'firebase-admin/firestore';
import { runeDexError } from '../errors';
import { consumeRateLimit, type RateLimitOptions } from '../rateLimit';

export interface ImportHiscoresDeps {
  db: Firestore;
  hiscores: HiscoresClient;
  now: () => Date;
  characterLimit: number;
  rateLimit: RateLimitOptions;
}

interface RsnHistoryEntry {
  rsn: string;
  changedAt: Timestamp;
}

interface ExistingCharacter {
  ref: DocumentReference;
  rsn: string;
  rsnKey: string;
  rsnHistory: RsnHistoryEntry[];
  ownershipStatus: string;
}

function parseRequest(data: unknown): ParsedImportHiscoresRequest {
  const result = importHiscoresRequestSchema.safeParse(data);
  if (!result.success) {
    throw runeDexError('INVALID_ARGUMENT', 'Request did not match the importHiscores contract');
  }
  return result.data;
}

async function lookupOrThrow(hiscores: HiscoresClient, rsn: string): Promise<HiscoresLookupResult> {
  try {
    return await hiscores.lookup(rsn);
  } catch (error) {
    if (isProviderError(error)) {
      if (error.code === 'notFound') {
        throw runeDexError('PLAYER_NOT_FOUND', 'No Hiscores entry for that name');
      }
      if (error.code === 'schemaChanged') {
        throw runeDexError('PROVIDER_SCHEMA_CHANGED', 'Hiscores format not recognised');
      }
      throw runeDexError('PROVIDER_UNAVAILABLE', 'Hiscores unavailable');
    }
    throw error;
  }
}

async function loadCharacter(
  db: Firestore,
  uid: string,
  characterId: string,
): Promise<ExistingCharacter | null> {
  const ref = db.doc(`users/${uid}/characters/${characterId}`);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  return {
    ref,
    rsn: snapshot.get('rsn') as string,
    rsnKey: snapshot.get('rsnKey') as string,
    rsnHistory: (snapshot.get('rsnHistory') as RsnHistoryEntry[] | undefined) ?? [],
    ownershipStatus: snapshot.get('ownershipStatus') as string,
  };
}

async function findCharacterByRsnKey(
  db: Firestore,
  uid: string,
  rsnKey: string,
): Promise<ExistingCharacter | null> {
  const query = await db
    .collection(`users/${uid}/characters`)
    .where('rsnKey', '==', rsnKey)
    .limit(1)
    .get();
  const doc = query.docs[0];
  return doc ? loadCharacter(db, uid, doc.id) : null;
}

/**
 * Looks up a player on the public Hiscores and stores the result as a `publicLookup` character.
 * Creates the first character, refreshes an existing one, or renames one the user owns.
 * Public stats are not proof of ownership (SPEC §6), so nothing here links an account hash.
 */
export async function handleImportHiscores(
  deps: ImportHiscoresDeps,
  uid: string | undefined,
  data: unknown,
): Promise<ImportHiscoresResponse> {
  if (!uid) throw runeDexError('UNAUTHENTICATED', 'Sign in to import a character');
  const request = parseRequest(data);
  const { db } = deps;

  const allowed = await consumeRateLimit(db, `importHiscores_${uid}`, deps.rateLimit, deps.now());
  if (!allowed) throw runeDexError('RATE_LIMITED', 'Too many lookups; try again shortly');

  const requestedKey = normaliseRsn(request.rsn);
  let existing: ExistingCharacter | null;
  if (request.characterId) {
    existing = await loadCharacter(db, uid, request.characterId);
    if (!existing) throw runeDexError('CHARACTER_NOT_FOUND', 'Character not found');
    if (existing.ownershipStatus === 'paired' && existing.rsnKey !== requestedKey) {
      // Paired characters change RSN only through the confirmed plugin flow (SPEC §7).
      throw runeDexError(
        'RSN_CHANGE_REQUIRES_CONFIRMATION',
        'Paired character names change via sync',
      );
    }
  } else {
    existing = await findCharacterByRsnKey(db, uid, requestedKey);
  }

  const { snapshot, cached } = await lookupOrThrow(deps.hiscores, request.rsn);
  const observedAt = Timestamp.fromDate(new Date(snapshot.fetchedAt));
  const canonicalKey = normaliseRsn(snapshot.rsn);

  const characterId = await db.runTransaction(async (transaction) => {
    const userRef = db.doc(`users/${uid}`);
    const userSnapshot = await transaction.get(userRef);
    let characterRef: DocumentReference;

    if (existing) {
      characterRef = existing.ref;
      const renamed = existing.rsnKey !== canonicalKey;
      const rsnHistory = renamed
        ? [{ rsn: existing.rsn, changedAt: observedAt }, ...existing.rsnHistory].slice(
            0,
            RSN_HISTORY_LIMIT,
          )
        : existing.rsnHistory;
      transaction.update(characterRef, {
        rsn: snapshot.rsn,
        rsnKey: canonicalKey,
        rsnHistory,
        accountType: request.accountType,
        lastSyncAt: observedAt,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      // Re-count inside the transaction so concurrent creates cannot exceed the limit.
      const count = await transaction.get(db.collection(`users/${uid}/characters`).count());
      if (count.data().count >= deps.characterLimit) {
        throw runeDexError('CHARACTER_LIMIT_REACHED', 'Character limit reached');
      }
      characterRef = db.collection(`users/${uid}/characters`).doc();
      transaction.set(characterRef, {
        rsn: snapshot.rsn,
        rsnKey: canonicalKey,
        rsnHistory: [],
        accountKey: null,
        accountType: request.accountType,
        ownershipStatus: 'publicLookup',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        lastSyncAt: observedAt,
        schemaVersion: FIRESTORE_SCHEMA_VERSION,
      });
    }

    // Hiscores never overwrite RuneLite-sourced state for paired characters (Phase 2).
    if (existing?.ownershipStatus !== 'paired') {
      transaction.set(characterRef.collection('state').doc('current'), {
        source: 'hiscores',
        observedAt,
        overall: snapshot.overall,
        skills: snapshot.skills,
        updatedAt: FieldValue.serverTimestamp(),
        schemaVersion: FIRESTORE_SCHEMA_VERSION,
      });
    }

    if (!userSnapshot.exists) {
      transaction.set(userRef, {
        selectedCharacterId: characterRef.id,
        createdAt: FieldValue.serverTimestamp(),
        schemaVersion: FIRESTORE_SCHEMA_VERSION,
      });
    } else if (!userSnapshot.get('selectedCharacterId')) {
      transaction.update(userRef, { selectedCharacterId: characterRef.id });
    }

    return characterRef.id;
  });

  return { characterId, rsn: snapshot.rsn, fetchedAt: snapshot.fetchedAt, cached };
}
