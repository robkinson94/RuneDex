import { skillActionsDocumentSchema, type SkillAction } from '@runedex/contracts';
import type { SkillCalcClient, SkillCalcModule } from '@runedex/providers';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SKILL_ACTIONS_MANIFEST_PATH, syncSkillActions } from './sync';

// Runs against the Firestore emulator. Synthetic skill actions only.
const PROJECT_ID = 'demo-runedex';
const NOW = new Date('2026-12-14T04:15:00.000Z');

function action(name: string, level: number, xp: number): SkillAction {
  return { name, label: null, level, xp, members: false, category: 'Synthetic' };
}

function modules(woodcuttingXp = 25): SkillCalcModule[] {
  return [
    {
      skill: 'woodcutting',
      actions: [action('Synthetic log', 1, woodcuttingXp), action('Synthetic yew', 60, 175)],
      revisionId: 101,
      skipped: 0,
    },
    { skill: 'fishing', actions: [action('Synthetic fish', 1, 10)], revisionId: 102, skipped: 1 },
  ];
}

function clientReturning(result: SkillCalcModule[]): SkillCalcClient {
  return { fetchSkillActions: () => Promise.resolve({ modules: result }) };
}

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error('FIRESTORE_EMULATOR_HOST is not set; run via npm run test:emulators');
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function versionExists(version: string): Promise<boolean> {
  const skills = await getFirestore()
    .collection(`${SKILL_ACTIONS_MANIFEST_PATH}/versions/${version}/skills`)
    .get();
  return !skills.empty;
}

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT_ID });
});

beforeEach(clearFirestore);

describe('syncSkillActions (emulator)', () => {
  const run = (result: SkillCalcModule[]) =>
    syncSkillActions({ db: getFirestore(), client: clientReturning(result), now: () => NOW });

  it('writes one document per skill, then a manifest that points at them', async () => {
    const result = await run(modules());
    expect(result).toMatchObject({ changed: true, actionCount: 3, skipped: 1 });

    const manifest = await getFirestore().doc(SKILL_ACTIONS_MANIFEST_PATH).get();
    expect(manifest.get('currentVersion')).toBe(result.version);
    expect(manifest.get('skills')).toEqual(['woodcutting', 'fishing']);
    expect(manifest.get('source')).toBe('osrsWikiSkillCalc');
    expect(manifest.get('licence')).toBe('CC BY-NC-SA 3.0');

    const woodcutting = await getFirestore()
      .doc(`${SKILL_ACTIONS_MANIFEST_PATH}/versions/${result.version}/skills/woodcutting`)
      .get();
    const parsed = skillActionsDocumentSchema.parse(woodcutting.data());
    expect(parsed.sourceRevisionId).toBe(101);
    expect(parsed.actions.map((entry) => entry.name)).toEqual(['Synthetic log', 'Synthetic yew']);
  });

  it('does not rewrite unchanged data', async () => {
    const first = await run(modules());
    const second = await run(modules());
    expect(second).toMatchObject({ changed: false, version: first.version });
  });

  it('keeps the previous version for in-flight readers and deletes older ones', async () => {
    const first = await run(modules(25));
    const second = await run(modules(26));
    const third = await run(modules(27));
    expect(new Set([first.version, second.version, third.version]).size).toBe(3);

    const manifest = await getFirestore().doc(SKILL_ACTIONS_MANIFEST_PATH).get();
    expect(manifest.get('previousVersion')).toBe(second.version);
    expect(await versionExists(third.version)).toBe(true);
    expect(await versionExists(second.version)).toBe(true);
    expect(await versionExists(first.version)).toBe(false);
  });
});
