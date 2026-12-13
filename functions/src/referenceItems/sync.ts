import { createHash } from 'node:crypto';
import {
  FIRESTORE_SCHEMA_VERSION,
  REFERENCE_CHUNK_SIZE,
  REFERENCE_LICENCE,
  type ReferenceItem,
} from '@runedex/contracts';
import type { PricesWikiClient } from '@runedex/providers';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';

export const ITEMS_MANIFEST_PATH = 'referenceIndexes/items';

/** Firestore documents are capped at 1 MiB; stay well under it. */
const MAX_CHUNK_BYTES = 800_000;

export interface SyncReferenceItemsDeps {
  db: Firestore;
  client: PricesWikiClient;
  now: () => Date;
  chunkSize?: number;
}

export interface SyncReferenceItemsResult {
  changed: boolean;
  version: string;
  itemCount: number;
  chunkCount: number;
  skipped: number;
}

function contentVersion(items: ReferenceItem[]): string {
  return createHash('sha256').update(JSON.stringify(items)).digest('hex').slice(0, 16);
}

function chunk<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < values.length; start += size) {
    chunks.push(values.slice(start, start + size));
  }
  return chunks;
}

function versionChunksPath(version: string): string {
  return `${ITEMS_MANIFEST_PATH}/versions/${version}/chunks`;
}

/**
 * Refreshes item reference data as versioned chunks (ADR-007). New chunks are written before
 * the manifest switches, so clients never see a partial update. Unchanged data costs one write.
 * The version before the previous one is deleted; the previous one stays for in-flight readers.
 */
export async function syncReferenceItems(
  deps: SyncReferenceItemsDeps,
): Promise<SyncReferenceItemsResult> {
  const { db } = deps;
  const { items, skipped } = await deps.client.fetchItemMapping();
  const fetchedAt = Timestamp.fromDate(deps.now());
  const version = contentVersion(items);
  const chunks = chunk(items, deps.chunkSize ?? REFERENCE_CHUNK_SIZE);

  const manifestRef = db.doc(ITEMS_MANIFEST_PATH);
  const manifest = await manifestRef.get();
  const currentVersion = manifest.get('currentVersion') as string | undefined;

  if (currentVersion === version) {
    await manifestRef.update({ checkedAt: fetchedAt, updatedAt: FieldValue.serverTimestamp() });
    return { changed: false, version, itemCount: items.length, chunkCount: chunks.length, skipped };
  }

  const batch = db.batch();
  chunks.forEach((items, index) => {
    if (JSON.stringify(items).length > MAX_CHUNK_BYTES) {
      throw new Error(`Reference chunk ${index} is too large; reduce the chunk size`);
    }
    batch.set(db.doc(`${versionChunksPath(version)}/${index}`), {
      items,
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    });
  });
  await batch.commit();

  await manifestRef.set({
    currentVersion: version,
    // Field omitted (not undefined) on the first run.
    ...(currentVersion && { previousVersion: currentVersion }),
    chunkCount: chunks.length,
    itemCount: items.length,
    source: 'osrsWikiPrices',
    licence: REFERENCE_LICENCE,
    fetchedAt,
    checkedAt: fetchedAt,
    updatedAt: FieldValue.serverTimestamp(),
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });

  const staleVersion = manifest.get('previousVersion') as string | undefined;
  if (staleVersion && staleVersion !== version) {
    await db.recursiveDelete(db.doc(`${ITEMS_MANIFEST_PATH}/versions/${staleVersion}`));
  }

  return { changed: true, version, itemCount: items.length, chunkCount: chunks.length, skipped };
}
