import {
  FIRESTORE_SCHEMA_VERSION,
  observedQuestProgressSchema,
  questMarksSchema,
  type ObservedQuestProgress,
  type QuestMarks,
} from '@runedex/contracts';
import {
  arrayRemove,
  arrayUnion,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import type { Snapshot } from './characterService';
import { firebase } from './firebase';

function progressDoc(uid: string, characterId: string, id: 'questMarks' | 'current') {
  return doc(firebase().db, 'users', uid, 'characters', characterId, 'progress', id);
}

function questMarksDoc(uid: string, characterId: string) {
  return progressDoc(uid, characterId, 'questMarks');
}

/**
 * Quest states RuneLite reported for one character (server-written, ADR-009). `null` until the
 * plugin has sent them, or when quest sharing is off.
 */
export function subscribeToObservedQuests(
  uid: string,
  characterId: string,
  onNext: (snapshot: Snapshot<ObservedQuestProgress | null>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    progressDoc(uid, characterId, 'current'),
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        const observedAt = data?.observedAt;
        onNext({
          data:
            data && observedAt instanceof Timestamp
              ? observedQuestProgressSchema.parse({
                  quests: data.quests,
                  observedAt: observedAt.toDate().toISOString(),
                })
              : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid quest progress'));
      }
    },
    onError,
  );
}

/** Quests the player marked as done for one character. No document means none marked. */
export function subscribeToQuestMarks(
  uid: string,
  characterId: string,
  onNext: (snapshot: Snapshot<QuestMarks>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    questMarksDoc(uid, characterId),
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        onNext({
          data: questMarksSchema.parse({
            completed: data?.completed ?? [],
            // Pending server timestamps are null until the write is acknowledged.
            updatedAt:
              data?.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : null,
          }),
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid quest marks'));
      }
    },
    onError,
  );
}

/**
 * Array union and removal merge with other devices' edits instead of overwriting them.
 * Firestore rules validate the stored shape (firebase/firestore.rules).
 */
export async function markQuestsDone(
  uid: string,
  characterId: string,
  titles: readonly string[],
): Promise<void> {
  if (titles.length === 0) return;
  await setDoc(
    questMarksDoc(uid, characterId),
    {
      completed: arrayUnion(...titles),
      updatedAt: serverTimestamp(),
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    },
    { merge: true },
  );
}

export async function unmarkQuests(
  uid: string,
  characterId: string,
  titles: readonly string[],
): Promise<void> {
  if (titles.length === 0) return;
  await setDoc(
    questMarksDoc(uid, characterId),
    {
      completed: arrayRemove(...titles),
      updatedAt: serverTimestamp(),
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    },
    { merge: true },
  );
}
