import {
  characterSchema,
  characterStateSchema,
  confirmReportedRsnResponseSchema,
  importHiscoresResponseSchema,
  type Character,
  type CharacterState,
  type ConfirmReportedRsnRequest,
  type ConfirmReportedRsnResponse,
  type ImportHiscoresRequest,
  type ImportHiscoresResponse,
} from '@runedex/contracts';
import { doc, onSnapshot, Timestamp, type DocumentData } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firebase } from './firebase';

export interface Snapshot<T> {
  data: T;
  /** True when served from the local cache, e.g. while offline. Never present this as live. */
  fromCache: boolean;
}

type Unsubscribe = () => void;
type ErrorHandler = (error: Error) => void;

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function toCharacter(id: string, data: DocumentData): Character {
  const history = Array.isArray(data.rsnHistory) ? data.rsnHistory : [];
  return characterSchema.parse({
    id,
    rsn: data.rsn,
    rsnHistory: history.map((entry: DocumentData) => ({
      rsn: entry.rsn,
      changedAt: toIso(entry.changedAt),
    })),
    accountType: data.accountType,
    ownershipStatus: data.ownershipStatus,
    lastSyncAt: toIso(data.lastSyncAt),
    reportedRsn: typeof data.reportedRsn === 'string' ? data.reportedRsn : null,
  });
}

function toCharacterState(data: DocumentData): CharacterState {
  // Hiscores-only state has no inventory, equipment or connection fields: treat them as unknown.
  return characterStateSchema.parse({
    source: data.source,
    observedAt: toIso(data.observedAt),
    overall: data.overall,
    skills: data.skills ?? {},
    inventory: data.inventory ?? null,
    equipment: data.equipment ?? null,
    connectionStatus: data.connectionStatus ?? null,
    lastHeartbeatAt: toIso(data.lastHeartbeatAt),
    session:
      data.session && toIso(data.session.startedAt)
        ? { startedAt: toIso(data.session.startedAt), startXp: data.session.startXp ?? {} }
        : null,
  });
}

export function subscribeToSelectedCharacterId(
  uid: string,
  onNext: (snapshot: Snapshot<string | null>) => void,
  onError: ErrorHandler,
): Unsubscribe {
  return onSnapshot(
    doc(firebase().db, 'users', uid),
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
    (snapshot) => {
      const id = snapshot.get('selectedCharacterId');
      onNext({
        data: typeof id === 'string' && id.length > 0 ? id : null,
        fromCache: snapshot.metadata.fromCache,
      });
    },
    onError,
  );
}

export function subscribeToCharacter(
  uid: string,
  characterId: string,
  onNext: (snapshot: Snapshot<Character | null>) => void,
  onError: ErrorHandler,
): Unsubscribe {
  return onSnapshot(
    doc(firebase().db, 'users', uid, 'characters', characterId),
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        onNext({
          data: data ? toCharacter(snapshot.id, data) : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid character data'));
      }
    },
    onError,
  );
}

export function subscribeToCharacterState(
  uid: string,
  characterId: string,
  onNext: (snapshot: Snapshot<CharacterState | null>) => void,
  onError: ErrorHandler,
): Unsubscribe {
  return onSnapshot(
    doc(firebase().db, 'users', uid, 'characters', characterId, 'state', 'current'),
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        onNext({
          data: data ? toCharacterState(data) : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid character state'));
      }
    },
    onError,
  );
}

export async function importHiscores(
  request: ImportHiscoresRequest,
): Promise<ImportHiscoresResponse> {
  const callable = httpsCallable<ImportHiscoresRequest, unknown>(
    firebase().functions,
    'importHiscores',
  );
  const result = await callable(request);
  return importHiscoresResponseSchema.parse(result.data);
}

/** Accepts the name RuneLite reported for a paired character (SPEC §7). */
export async function confirmReportedRsn(
  request: ConfirmReportedRsnRequest,
): Promise<ConfirmReportedRsnResponse> {
  const callable = httpsCallable<ConfirmReportedRsnRequest, unknown>(
    firebase().functions,
    'confirmReportedRsn',
  );
  const result = await callable(request);
  return confirmReportedRsnResponseSchema.parse(result.data);
}
