import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { ALICE_UID, BOB_UID, aliceCharacter } from '../fixtures/users';

let env: RulesTestEnvironment;
const ALICE_CHARACTER_PATH = `users/${ALICE_UID}/characters/c1`;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-runedex',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), ALICE_CHARACTER_PATH), aliceCharacter);
    await setDoc(doc(context.firestore(), `entitlements/${ALICE_UID}`), { tier: 'free' });
  });
});

describe('firestore rules: user isolation', () => {
  it('lets a user read their own character', async () => {
    const db = env.authenticatedContext(ALICE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, ALICE_CHARACTER_PATH)));
  });

  it("denies reading another user's character", async () => {
    const db = env.authenticatedContext(BOB_UID).firestore();
    await assertFails(getDoc(doc(db, ALICE_CHARACTER_PATH)));
  });

  it('denies unauthenticated reads', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, ALICE_CHARACTER_PATH)));
  });

  it('denies client writes, even to the owner tree', async () => {
    const db = env.authenticatedContext(ALICE_UID).firestore();
    await assertFails(setDoc(doc(db, ALICE_CHARACTER_PATH), { rsn: 'Renamed' }));
  });
});

describe('firestore rules: server-only collections', () => {
  it.each(['entitlements', 'usage', 'accountKeys', 'pairingCodes', 'webhookEvents'])(
    'denies client reads of %s',
    async (collection) => {
      const db = env.authenticatedContext(ALICE_UID).firestore();
      await assertFails(getDoc(doc(db, `${collection}/${ALICE_UID}`)));
    },
  );

  it('denies client writes to entitlements', async () => {
    const db = env.authenticatedContext(ALICE_UID).firestore();
    await assertFails(setDoc(doc(db, `entitlements/${ALICE_UID}`), { tier: 'pro' }));
  });
});

describe('firestore rules: reference data', () => {
  const CHUNK_PATH = 'referenceIndexes/items/versions/v1/chunks/0';

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'referenceIndexes/items'), { currentVersion: 'v1' });
      await setDoc(doc(context.firestore(), CHUNK_PATH), { items: [] });
    });
  });

  it('lets signed-in users read the manifest and chunks', async () => {
    const db = env.authenticatedContext(ALICE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, 'referenceIndexes/items')));
    await assertSucceeds(getDoc(doc(db, CHUNK_PATH)));
  });

  it('denies unauthenticated reads', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, CHUNK_PATH)));
  });

  it('denies client writes', async () => {
    const db = env.authenticatedContext(ALICE_UID).firestore();
    await assertFails(setDoc(doc(db, CHUNK_PATH), { items: [{ id: 1 }] }));
  });
});
