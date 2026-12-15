import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { SKILL_KEYS } from '@runedex/contracts';
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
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

describe('firestore rules: goals (client-written, validated)', () => {
  const GOALS = `users/${ALICE_UID}/characters/c1/goals`;
  const validGoal = (overrides: Record<string, unknown> = {}) => ({
    targetType: 'skillLevel',
    skill: 'attack',
    targetLevel: 85,
    status: 'active',
    createdAt: serverTimestamp(),
    schemaVersion: 1,
    ...overrides,
  });
  const aliceDb = () => env.authenticatedContext(ALICE_UID).firestore();

  it('lets the owner create a valid goal for every skill in the contract', async () => {
    for (const skill of SKILL_KEYS) {
      await assertSucceeds(setDoc(doc(aliceDb(), `${GOALS}/${skill}`), validGoal({ skill })));
    }
  });

  it.each([
    ['an unknown skill', { skill: 'dungeoneering' }],
    ['a level above 99', { targetLevel: 100 }],
    ['a level below 2', { targetLevel: 1 }],
    ['a non-integer level', { targetLevel: 85.5 }],
    ['an unknown status', { status: 'abandoned' }],
    ['an unexpected field', { premium: true }],
    ['a client-chosen timestamp', { createdAt: new Date('2020-01-01') }],
    ['a different schema version', { schemaVersion: 2 }],
  ])('rejects %s', async (_label, overrides) => {
    await assertFails(setDoc(doc(aliceDb(), `${GOALS}/g1`), validGoal(overrides)));
  });

  it("denies writing another user's goals", async () => {
    const bobDb = env.authenticatedContext(BOB_UID).firestore();
    await assertFails(setDoc(doc(bobDb, `${GOALS}/g1`), validGoal()));
  });

  it('denies goals for a character that does not exist', async () => {
    await assertFails(
      setDoc(doc(aliceDb(), `users/${ALICE_UID}/characters/missing/goals/g1`), validGoal()),
    );
  });

  it('allows completing a goal and changing its target, but not its skill or creation time', async () => {
    const ref = doc(aliceDb(), `${GOALS}/g1`);
    await setDoc(ref, validGoal());
    await assertSucceeds(updateDoc(ref, { status: 'completed' }));
    await assertSucceeds(updateDoc(ref, { targetLevel: 90 }));
    await assertFails(updateDoc(ref, { skill: 'strength' }));
    await assertFails(updateDoc(ref, { createdAt: new Date('2020-01-01') }));
  });

  it('lets the owner delete a goal', async () => {
    const ref = doc(aliceDb(), `${GOALS}/g1`);
    await setDoc(ref, validGoal());
    await assertSucceeds(deleteDoc(ref));
  });
});

describe('firestore rules: quest marks (client-written, validated)', () => {
  const MARKS = `users/${ALICE_UID}/characters/c1/progress/questMarks`;
  const marks = (overrides: Record<string, unknown> = {}) => ({
    completed: ['Synthetic Prequel'],
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
    ...overrides,
  });
  const aliceDb = () => env.authenticatedContext(ALICE_UID).firestore();

  it('lets the owner mark and unmark quests with merged array updates', async () => {
    const ref = doc(aliceDb(), MARKS);
    await assertSucceeds(setDoc(ref, marks()));
    await assertSucceeds(
      setDoc(
        ref,
        {
          completed: arrayUnion('Synthetic Sequel'),
          updatedAt: serverTimestamp(),
          schemaVersion: 1,
        },
        { merge: true },
      ),
    );
    await assertSucceeds(
      updateDoc(ref, { completed: arrayRemove('Synthetic Prequel'), updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(deleteDoc(ref));
  });

  it.each([
    [
      'a list that is too long',
      { completed: Array.from({ length: 501 }, (_, index) => `Q${index}`) },
    ],
    ['a completed value that is not a list', { completed: 'Synthetic Prequel' }],
    ['an unexpected field', { source: 'runelite' }],
    ['a client-chosen timestamp', { updatedAt: new Date('2020-01-01') }],
    ['a different schema version', { schemaVersion: 2 }],
  ])('rejects %s', async (_label, overrides) => {
    await assertFails(setDoc(doc(aliceDb(), MARKS), marks(overrides)));
  });

  it("denies writing another user's marks, or marks for a missing character", async () => {
    const bobDb = env.authenticatedContext(BOB_UID).firestore();
    await assertFails(setDoc(doc(bobDb, MARKS), marks()));
    await assertFails(
      setDoc(doc(aliceDb(), `users/${ALICE_UID}/characters/missing/progress/questMarks`), marks()),
    );
  });

  it('keeps the rest of the progress collection server-only', async () => {
    await assertFails(
      setDoc(doc(aliceDb(), `users/${ALICE_UID}/characters/c1/progress/current`), marks()),
    );
  });
});
