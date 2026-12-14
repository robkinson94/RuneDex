import {
  RSN_HISTORY_LIMIT,
  confirmReportedRsnRequestSchema,
  normaliseRsn,
  type ConfirmReportedRsnResponse,
} from '@runedex/contracts';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { runeDexError } from '../errors';

export interface ConfirmRsnDeps {
  db: Firestore;
  now: () => Date;
}

interface RsnHistoryEntry {
  rsn: string;
  changedAt: Timestamp;
}

/**
 * Applies the RSN that RuneLite reported for a paired character, once the user confirms it
 * (SPEC §7). The previous name goes into the bounded history. The request must name the
 * reported RSN the user saw, so a different report that arrived in between is never applied.
 */
export async function handleConfirmReportedRsn(
  deps: ConfirmRsnDeps,
  uid: string | undefined,
  data: unknown,
): Promise<ConfirmReportedRsnResponse> {
  if (!uid) throw runeDexError('UNAUTHENTICATED', 'Sign in to update a character');
  const request = confirmReportedRsnRequestSchema.safeParse(data);
  if (!request.success)
    throw runeDexError('INVALID_ARGUMENT', 'Request did not match the contract');

  const { db } = deps;
  const characterRef = db.doc(`users/${uid}/characters/${request.data.characterId}`);
  return db.runTransaction(async (transaction) => {
    const character = await transaction.get(characterRef);
    if (!character.exists) throw runeDexError('CHARACTER_NOT_FOUND', 'Character not found');

    const reportedRsn = character.get('reportedRsn') as string | null | undefined;
    if (
      character.get('ownershipStatus') !== 'paired' ||
      !reportedRsn ||
      normaliseRsn(reportedRsn) !== normaliseRsn(request.data.rsn)
    ) {
      throw runeDexError('REPORTED_RSN_CHANGED', 'No matching reported name to confirm');
    }

    const history = (character.get('rsnHistory') as RsnHistoryEntry[] | undefined) ?? [];
    transaction.update(characterRef, {
      // The reported spelling (from the game) wins over the one the client echoed back.
      rsn: reportedRsn,
      rsnKey: normaliseRsn(reportedRsn),
      rsnHistory: [
        { rsn: character.get('rsn') as string, changedAt: Timestamp.fromDate(deps.now()) },
        ...history,
      ].slice(0, RSN_HISTORY_LIMIT),
      reportedRsn: null,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { rsn: reportedRsn };
  });
}
