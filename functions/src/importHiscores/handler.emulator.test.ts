import {
  SKILLS,
  type HiscoresSnapshot,
  type SkillKey,
  type HiscoresSkill,
} from '@runedex/contracts';
import { ProviderError, type HiscoresClient } from '@runedex/providers';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleImportHiscores, type ImportHiscoresDeps } from './handler';

// Runs against the Firestore emulator (FIRESTORE_EMULATOR_HOST is set by emulators:exec).
// Synthetic players only.
const PROJECT_ID = 'demo-runedex';
const ALICE = 'synthetic-alice';
const BOB = 'synthetic-bob';
const NOW = new Date('2026-12-13T12:00:00.000Z');

function snapshotFor(rsn: string): HiscoresSnapshot {
  const skills = Object.fromEntries(
    SKILLS.map(({ key }, index): [SkillKey, HiscoresSkill] => [
      key,
      { rank: 1_000 + index, level: 50, xp: 101_333 },
    ]),
  ) as Record<SkillKey, HiscoresSkill>;
  return {
    rsn,
    overall: { rank: 5_000, level: 1_200, xp: 2_431_992 },
    skills,
    unrecognisedSkills: [],
    fetchedAt: NOW.toISOString(),
  };
}

function fakeHiscores(): HiscoresClient & { lookup: ReturnType<typeof vi.fn> } {
  return {
    lookup: vi.fn(async (rsn: string) => {
      if (rsn.toLowerCase().startsWith('missing')) {
        throw new ProviderError('notFound', 'not found');
      }
      // The Hiscores return the canonical display name; simulate title-casing.
      const canonical = rsn.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      return { snapshot: snapshotFor(canonical), cached: false };
    }),
  };
}

let deps: ImportHiscoresDeps;

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('FIRESTORE_EMULATOR_HOST is not set; run via npm run test:emulators');
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(HttpsError);
  expect((error as HttpsError).details).toEqual({ code });
}

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT_ID });
});

beforeEach(async () => {
  await clearFirestore();
  deps = {
    db: getFirestore(),
    hiscores: fakeHiscores(),
    now: () => NOW,
    characterLimit: 1,
    rateLimit: { limit: 10, windowMs: 60_000 },
  };
});

describe('importHiscores handler (emulator)', () => {
  it('requires authentication', async () => {
    await expectCode(handleImportHiscores(deps, undefined, { rsn: 'Synth' }), 'UNAUTHENTICATED');
  });

  it('rejects requests that do not match the contract', async () => {
    await expectCode(handleImportHiscores(deps, ALICE, { rsn: 'bad!name' }), 'INVALID_ARGUMENT');
    await expectCode(
      handleImportHiscores(deps, ALICE, { rsn: 'Synth', premium: true }),
      'INVALID_ARGUMENT',
    );
  });

  it('creates the first character with state and selects it', async () => {
    const result = await handleImportHiscores(deps, ALICE, { rsn: 'synth hero' });
    expect(result).toMatchObject({ rsn: 'Synth Hero', cached: false });

    const db = getFirestore();
    const character = await db.doc(`users/${ALICE}/characters/${result.characterId}`).get();
    expect(character.data()).toMatchObject({
      rsn: 'Synth Hero',
      rsnKey: 'synth hero',
      rsnHistory: [],
      accountKey: null,
      accountType: 'normal',
      ownershipStatus: 'publicLookup',
      schemaVersion: 1,
    });

    const state = await character.ref.collection('state').doc('current').get();
    expect(state.get('source')).toBe('hiscores');
    expect(state.get('skills.attack')).toEqual({ rank: 1_000, level: 50, xp: 101_333 });
    expect(state.get('observedAt').toDate()).toEqual(NOW);

    const user = await db.doc(`users/${ALICE}`).get();
    expect(user.get('selectedCharacterId')).toBe(result.characterId);
  });

  it('refreshes the same character when the same name is imported again', async () => {
    const first = await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    const second = await handleImportHiscores(deps, ALICE, { rsn: 'synth_hero' });
    expect(second.characterId).toBe(first.characterId);
  });

  it('enforces the character limit for a different name', async () => {
    await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    await expectCode(
      handleImportHiscores(deps, ALICE, { rsn: 'Other Synth' }),
      'CHARACTER_LIMIT_REACHED',
    );
  });

  it('renames an owned character and records bounded history', async () => {
    const { characterId } = await handleImportHiscores(deps, ALICE, { rsn: 'Old Synth' });
    await handleImportHiscores(deps, ALICE, { rsn: 'New Synth', characterId });

    const character = await getFirestore().doc(`users/${ALICE}/characters/${characterId}`).get();
    expect(character.get('rsn')).toBe('New Synth');
    expect(character.get('rsnHistory')).toHaveLength(1);
    expect(character.get('rsnHistory')[0].rsn).toBe('Old Synth');
  });

  it("cannot refresh another user's character", async () => {
    const { characterId } = await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    await expectCode(
      handleImportHiscores(deps, BOB, { rsn: 'Synth Hero', characterId }),
      'CHARACTER_NOT_FOUND',
    );
  });

  it('refuses to rename a paired character through Hiscores', async () => {
    const { characterId } = await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    await getFirestore()
      .doc(`users/${ALICE}/characters/${characterId}`)
      .update({ ownershipStatus: 'paired' });
    await expectCode(
      handleImportHiscores(deps, ALICE, { rsn: 'Renamed', characterId }),
      'RSN_CHANGE_REQUIRES_CONFIRMATION',
    );
  });

  it('reports a missing player and writes nothing', async () => {
    await expectCode(handleImportHiscores(deps, ALICE, { rsn: 'missing one' }), 'PLAYER_NOT_FOUND');
    const characters = await getFirestore().collection(`users/${ALICE}/characters`).get();
    expect(characters.empty).toBe(true);
  });

  it('rate-limits per user', async () => {
    deps.rateLimit = { limit: 2, windowMs: 60_000 };
    await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    await handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' });
    await expectCode(handleImportHiscores(deps, ALICE, { rsn: 'Synth Hero' }), 'RATE_LIMITED');
    // Another user is unaffected.
    await expect(handleImportHiscores(deps, BOB, { rsn: 'Synth Hero' })).resolves.toBeDefined();
  });
});
