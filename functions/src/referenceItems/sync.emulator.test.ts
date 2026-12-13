import type { ReferenceItem } from '@runedex/contracts';
import type { PricesWikiClient } from '@runedex/providers';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ITEMS_MANIFEST_PATH, syncReferenceItems } from './sync';

// Runs against the Firestore emulator. Synthetic items only.
const PROJECT_ID = 'demo-runedex';
const NOW = new Date('2026-12-13T04:00:00.000Z');

function item(id: number, name = `Synthetic item ${id}`): ReferenceItem {
  return {
    id,
    name,
    examine: 'Synthetic.',
    members: id % 2 === 0,
    value: id,
    highAlch: null,
    lowAlch: null,
    buyLimit: null,
  };
}

function clientReturning(items: ReferenceItem[]): PricesWikiClient {
  return { fetchItemMapping: () => Promise.resolve({ items, skipped: 0 }) };
}

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('FIRESTORE_EMULATOR_HOST is not set; run via npm run test:emulators');
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function versionExists(version: string): Promise<boolean> {
  const chunks = await getFirestore()
    .collection(`${ITEMS_MANIFEST_PATH}/versions/${version}/chunks`)
    .get();
  return !chunks.empty;
}

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT_ID });
});

beforeEach(clearFirestore);

describe('syncReferenceItems (emulator)', () => {
  const run = (items: ReferenceItem[]) =>
    syncReferenceItems({
      db: getFirestore(),
      client: clientReturning(items),
      now: () => NOW,
      chunkSize: 2,
    });

  it('writes chunks, then a manifest that points at them', async () => {
    const result = await run([item(1), item(2), item(3)]);
    expect(result).toMatchObject({ changed: true, itemCount: 3, chunkCount: 2 });

    const manifest = await getFirestore().doc(ITEMS_MANIFEST_PATH).get();
    expect(manifest.data()).toMatchObject({
      currentVersion: result.version,
      chunkCount: 2,
      itemCount: 3,
      source: 'osrsWikiPrices',
      licence: 'CC BY-NC-SA 3.0',
      schemaVersion: 1,
    });
    expect(manifest.get('previousVersion')).toBeUndefined();

    const chunk = await getFirestore()
      .doc(`${ITEMS_MANIFEST_PATH}/versions/${result.version}/chunks/1`)
      .get();
    expect(chunk.get('items')).toEqual([item(3)]);
  });

  it('does not rewrite chunks when nothing changed', async () => {
    const first = await run([item(1), item(2)]);
    const second = await run([item(1), item(2)]);
    expect(second).toMatchObject({ changed: false, version: first.version });
  });

  it('keeps the previous version and deletes the one before it', async () => {
    const v1 = await run([item(1)]);
    const v2 = await run([item(1), item(2)]);
    expect(await versionExists(v1.version)).toBe(true);

    const v3 = await run([item(1), item(2), item(3)]);
    const manifest = await getFirestore().doc(ITEMS_MANIFEST_PATH).get();
    expect(manifest.get('currentVersion')).toBe(v3.version);
    expect(manifest.get('previousVersion')).toBe(v2.version);
    expect(await versionExists(v1.version)).toBe(false);
    expect(await versionExists(v2.version)).toBe(true);
  });
});
