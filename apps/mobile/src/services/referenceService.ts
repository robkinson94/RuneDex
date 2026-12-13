import {
  referenceItemChunkSchema,
  referenceManifestSchema,
  type ReferenceItem,
  type ReferenceManifest,
} from '@runedex/contracts';
import { doc, getDoc, onSnapshot, Timestamp } from 'firebase/firestore';
import type { Snapshot } from './characterService';
import { firebase } from './firebase';

const MANIFEST_PATH = 'referenceIndexes/items';

/** Live manifest for item reference data (ADR-007). `null` until the first server sync. */
export function subscribeToItemManifest(
  onNext: (snapshot: Snapshot<ReferenceManifest | null>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(firebase().db, MANIFEST_PATH),
    (snapshot) => {
      try {
        const data = snapshot.data();
        const fetchedAt = data?.fetchedAt;
        onNext({
          data: data
            ? referenceManifestSchema.parse({
                currentVersion: data.currentVersion,
                chunkCount: data.chunkCount,
                itemCount: data.itemCount,
                source: data.source,
                licence: data.licence,
                fetchedAt: fetchedAt instanceof Timestamp ? fetchedAt.toDate().toISOString() : null,
              })
            : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid reference manifest'));
      }
    },
    onError,
  );
}

/** Loads every chunk of a version. Firestore's cache serves repeat loads offline. */
export async function loadItemChunks(manifest: ReferenceManifest): Promise<ReferenceItem[]> {
  const { db } = firebase();
  const chunks = await Promise.all(
    Array.from({ length: manifest.chunkCount }, (_, index) =>
      getDoc(doc(db, MANIFEST_PATH, 'versions', manifest.currentVersion, 'chunks', String(index))),
    ),
  );
  return chunks.flatMap((chunk) => {
    if (!chunk.exists()) throw new Error('Reference chunk missing');
    return referenceItemChunkSchema.parse(chunk.data()).items;
  });
}
