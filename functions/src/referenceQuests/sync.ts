import { createHash } from 'node:crypto';
import { FIRESTORE_SCHEMA_VERSION, REFERENCE_LICENCE } from '@runedex/contracts';
import { findMissingPrerequisites, findQuestCycles } from '@runedex/domain';
import type { QuestClient } from '@runedex/providers';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';

export const QUESTS_MANIFEST_PATH = 'referenceIndexes/quests';

/** Firestore documents are capped at 1 MiB; the quest list is about 95 KB today. */
const MAX_DOCUMENT_BYTES = 800_000;

export interface SyncQuestsDeps {
  db: Firestore;
  client: QuestClient;
  now: () => Date;
}

export interface SyncQuestsResult {
  changed: boolean;
  version: string;
  questCount: number;
  missingRequirements: number;
}

/** Wiki data that would make the planner wrong; the last good version stays live instead. */
export class QuestGraphError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuestGraphError';
  }
}

/**
 * Publishes the quest list as one versioned document, then switches the manifest (the ADR-007
 * pattern). The version is a content hash, so unchanged data costs one write. Prerequisite
 * cycles or references to unlisted quests stop the update (SPEC §12).
 */
export async function syncQuests(deps: SyncQuestsDeps): Promise<SyncQuestsResult> {
  const { db } = deps;
  const { quests, sourceRevisions, missingRequirements } = await deps.client.fetchQuests();

  const cycles = findQuestCycles(quests);
  if (cycles.length > 0) {
    throw new QuestGraphError(`Quest prerequisites form a cycle: ${cycles[0]?.join(' → ')}`);
  }
  const missing = findMissingPrerequisites(quests);
  if (missing.length > 0) {
    throw new QuestGraphError(`${missing.length} quest prerequisites are not in the quest list`);
  }

  const fetchedAt = Timestamp.fromDate(deps.now());
  const version = createHash('sha256').update(JSON.stringify(quests)).digest('hex').slice(0, 16);
  const questCount = quests.length;

  const manifestRef = db.doc(QUESTS_MANIFEST_PATH);
  const manifest = await manifestRef.get();
  const currentVersion = manifest.get('currentVersion') as string | undefined;

  if (currentVersion === version) {
    await manifestRef.update({ checkedAt: fetchedAt, updatedAt: FieldValue.serverTimestamp() });
    return { changed: false, version, questCount, missingRequirements };
  }

  const document = { quests, sourceRevisions };
  if (JSON.stringify(document).length > MAX_DOCUMENT_BYTES) {
    throw new Error('Quest data is too large for one document');
  }
  await db.doc(`${QUESTS_MANIFEST_PATH}/versions/${version}`).set({
    ...document,
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });

  await manifestRef.set({
    currentVersion: version,
    // Field omitted (not undefined) on the first run.
    ...(currentVersion && { previousVersion: currentVersion }),
    questCount,
    source: 'osrsWikiQuests',
    licence: REFERENCE_LICENCE,
    fetchedAt,
    checkedAt: fetchedAt,
    updatedAt: FieldValue.serverTimestamp(),
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });

  const staleVersion = manifest.get('previousVersion') as string | undefined;
  if (staleVersion && staleVersion !== version) {
    await db.doc(`${QUESTS_MANIFEST_PATH}/versions/${staleVersion}`).delete();
  }

  return { changed: true, version, questCount, missingRequirements };
}
