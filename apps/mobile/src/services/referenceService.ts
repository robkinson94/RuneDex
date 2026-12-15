import {
  questsDocumentSchema,
  questsManifestSchema,
  referenceItemChunkSchema,
  referenceManifestSchema,
  skillActionsDocumentSchema,
  skillActionsManifestSchema,
  type QuestsManifest,
  type ReferenceItem,
  type ReferenceManifest,
  type ReferenceQuest,
  type SkillAction,
  type SkillActionsManifest,
  type SkillKey,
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
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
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

const SKILL_ACTIONS_MANIFEST_PATH = 'referenceIndexes/skillActions';

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

/** Live manifest for wiki skill calculator data. `null` until the first server sync. */
export function subscribeToSkillActionsManifest(
  onNext: (snapshot: Snapshot<SkillActionsManifest | null>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(firebase().db, SKILL_ACTIONS_MANIFEST_PATH),
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        onNext({
          data: data
            ? skillActionsManifestSchema.parse({
                currentVersion: data.currentVersion,
                skills: data.skills,
                actionCount: data.actionCount,
                source: data.source,
                licence: data.licence,
                fetchedAt: toIso(data.fetchedAt),
              })
            : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid skill actions manifest'));
      }
    },
    onError,
  );
}

/** One skill's actions for a manifest version (about 100 KB at most; cached offline). */
export async function loadSkillActions(version: string, skill: SkillKey): Promise<SkillAction[]> {
  const snapshot = await getDoc(
    doc(firebase().db, SKILL_ACTIONS_MANIFEST_PATH, 'versions', version, 'skills', skill),
  );
  if (!snapshot.exists()) throw new Error('Skill actions missing');
  return skillActionsDocumentSchema.parse(snapshot.data()).actions;
}

const QUESTS_MANIFEST_PATH = 'referenceIndexes/quests';

/** Live manifest for wiki quest data (ADR-009). `null` until the first server sync. */
export function subscribeToQuestsManifest(
  onNext: (snapshot: Snapshot<QuestsManifest | null>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(firebase().db, QUESTS_MANIFEST_PATH),
    // Metadata changes too, so `fromCache` flips to false once the server confirms the data.
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        const data = snapshot.data();
        onNext({
          data: data
            ? questsManifestSchema.parse({
                currentVersion: data.currentVersion,
                questCount: data.questCount,
                source: data.source,
                licence: data.licence,
                fetchedAt: toIso(data.fetchedAt),
              })
            : null,
          fromCache: snapshot.metadata.fromCache,
        });
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Invalid quests manifest'));
      }
    },
    onError,
  );
}

/** Every released quest for a manifest version (about 95 KB; cached offline). */
export async function loadQuests(version: string): Promise<ReferenceQuest[]> {
  const snapshot = await getDoc(doc(firebase().db, QUESTS_MANIFEST_PATH, 'versions', version));
  if (!snapshot.exists()) throw new Error('Quest data missing');
  return questsDocumentSchema.parse(snapshot.data()).quests;
}
