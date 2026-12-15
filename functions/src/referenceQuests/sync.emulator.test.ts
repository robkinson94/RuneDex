import { questsDocumentSchema, type ReferenceQuest } from '@runedex/contracts';
import type { QuestClient, QuestDataResult } from '@runedex/providers';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { QUESTS_MANIFEST_PATH, QuestGraphError, syncQuests } from './sync';

// Runs against the Firestore emulator. Synthetic quests only.
const PROJECT_ID = 'demo-runedex';
const NOW = new Date('2026-12-15T04:30:00.000Z');

function quest(title: string, number: string, prerequisites: string[] = []): ReferenceQuest {
  return {
    title,
    number,
    members: false,
    difficulty: 'Novice',
    length: 'Short',
    questPoints: 1,
    series: null,
    partOf: null,
    requirements: prerequisites.map((prerequisite) => ({ kind: 'quest', title: prerequisite })),
  };
}

function data(quests: ReferenceQuest[]): QuestDataResult {
  return {
    quests,
    sourceRevisions: { freeToPlayList: 101, membersList: 102 },
    missingRequirements: 0,
  };
}

const VALID = [
  quest('Synthetic Prequel', '1'),
  quest('Synthetic Sequel', '2', ['Synthetic Prequel']),
];

function clientReturning(result: QuestDataResult): QuestClient {
  return { fetchQuests: () => Promise.resolve(result) };
}

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('FIRESTORE_EMULATOR_HOST is not set; run via npm run test:emulators');
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function versionExists(version: string): Promise<boolean> {
  return (await getFirestore().doc(`${QUESTS_MANIFEST_PATH}/versions/${version}`).get()).exists;
}

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT_ID });
});

beforeEach(clearFirestore);

describe('syncQuests (emulator)', () => {
  const run = (quests: ReferenceQuest[]) =>
    syncQuests({ db: getFirestore(), client: clientReturning(data(quests)), now: () => NOW });

  it('writes the quest list, then a manifest that points at it', async () => {
    const result = await run(VALID);
    expect(result).toMatchObject({ changed: true, questCount: 2, missingRequirements: 0 });

    const manifest = await getFirestore().doc(QUESTS_MANIFEST_PATH).get();
    expect(manifest.get('currentVersion')).toBe(result.version);
    expect(manifest.get('questCount')).toBe(2);
    expect(manifest.get('source')).toBe('osrsWikiQuests');
    expect(manifest.get('licence')).toBe('CC BY-NC-SA 3.0');

    const stored = await getFirestore()
      .doc(`${QUESTS_MANIFEST_PATH}/versions/${result.version}`)
      .get();
    const parsed = questsDocumentSchema.parse(stored.data());
    expect(parsed.quests.map((entry) => entry.title)).toEqual([
      'Synthetic Prequel',
      'Synthetic Sequel',
    ]);
    expect(parsed.sourceRevisions).toEqual({ freeToPlayList: 101, membersList: 102 });
  });

  it('does not rewrite unchanged data', async () => {
    const first = await run(VALID);
    const second = await run(VALID);
    expect(second).toMatchObject({ changed: false, version: first.version });
  });

  it('keeps the previous version for in-flight readers and deletes older ones', async () => {
    const first = await run(VALID);
    const second = await run([...VALID, quest('Synthetic Third', '3')]);
    const third = await run([...VALID, quest('Synthetic Fourth', '4')]);

    const manifest = await getFirestore().doc(QUESTS_MANIFEST_PATH).get();
    expect(manifest.get('previousVersion')).toBe(second.version);
    expect(await versionExists(third.version)).toBe(true);
    expect(await versionExists(second.version)).toBe(true);
    expect(await versionExists(first.version)).toBe(false);
  });

  it('keeps the last good version when prerequisites form a cycle or point nowhere', async () => {
    const good = await run(VALID);
    const cyclic = [
      quest('Synthetic Prequel', '1', ['Synthetic Sequel']),
      quest('Synthetic Sequel', '2', ['Synthetic Prequel']),
    ];
    await expect(run(cyclic)).rejects.toBeInstanceOf(QuestGraphError);
    await expect(run([quest('Synthetic Orphan', '1', ['Synthetic Ghost'])])).rejects.toThrow(
      /not in the quest list/,
    );

    const manifest = await getFirestore().doc(QUESTS_MANIFEST_PATH).get();
    expect(manifest.get('currentVersion')).toBe(good.version);
  });
});
