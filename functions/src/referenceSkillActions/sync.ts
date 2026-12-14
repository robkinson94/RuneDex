import { createHash } from 'node:crypto';
import { FIRESTORE_SCHEMA_VERSION, REFERENCE_LICENCE } from '@runedex/contracts';
import type { SkillCalcClient, SkillCalcModule } from '@runedex/providers';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';

export const SKILL_ACTIONS_MANIFEST_PATH = 'referenceIndexes/skillActions';

/** Firestore documents are capped at 1 MiB; the largest skill is about 100 KB today. */
const MAX_DOCUMENT_BYTES = 800_000;

export interface SyncSkillActionsDeps {
  db: Firestore;
  client: SkillCalcClient;
  now: () => Date;
}

export interface SyncSkillActionsResult {
  changed: boolean;
  version: string;
  actionCount: number;
  skipped: number;
}

function contentVersion(modules: SkillCalcModule[]): string {
  const content = modules.map(({ skill, actions }) => ({ skill, actions }));
  return createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 16);
}

function skillsPath(version: string): string {
  return `${SKILL_ACTIONS_MANIFEST_PATH}/versions/${version}/skills`;
}

/**
 * Publishes wiki skill calculator data as one document per skill under a versioned path, then
 * switches the manifest (the ADR-007 pattern), so clients never see a partial update. The
 * version is a content hash: wiki edits that do not change the normalised data cost one write.
 */
export async function syncSkillActions(
  deps: SyncSkillActionsDeps,
): Promise<SyncSkillActionsResult> {
  const { db } = deps;
  const { modules } = await deps.client.fetchSkillActions();
  const fetchedAt = Timestamp.fromDate(deps.now());
  const version = contentVersion(modules);
  const actionCount = modules.reduce((total, module) => total + module.actions.length, 0);
  const skipped = modules.reduce((total, module) => total + module.skipped, 0);

  const manifestRef = db.doc(SKILL_ACTIONS_MANIFEST_PATH);
  const manifest = await manifestRef.get();
  const currentVersion = manifest.get('currentVersion') as string | undefined;

  if (currentVersion === version) {
    await manifestRef.update({ checkedAt: fetchedAt, updatedAt: FieldValue.serverTimestamp() });
    return { changed: false, version, actionCount, skipped };
  }

  const batch = db.batch();
  for (const module of modules) {
    const document = {
      skill: module.skill,
      actions: module.actions,
      sourceRevisionId: module.revisionId,
    };
    if (JSON.stringify(document).length > MAX_DOCUMENT_BYTES) {
      throw new Error(`Skill actions for ${module.skill} are too large for one document`);
    }
    batch.set(db.doc(`${skillsPath(version)}/${module.skill}`), {
      ...document,
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    });
  }
  await batch.commit();

  await manifestRef.set({
    currentVersion: version,
    // Field omitted (not undefined) on the first run.
    ...(currentVersion && { previousVersion: currentVersion }),
    skills: modules.map((module) => module.skill),
    actionCount,
    source: 'osrsWikiSkillCalc',
    licence: REFERENCE_LICENCE,
    fetchedAt,
    checkedAt: fetchedAt,
    updatedAt: FieldValue.serverTimestamp(),
    schemaVersion: FIRESTORE_SCHEMA_VERSION,
  });

  const staleVersion = manifest.get('previousVersion') as string | undefined;
  if (staleVersion && staleVersion !== version) {
    await db.recursiveDelete(db.doc(`${SKILL_ACTIONS_MANIFEST_PATH}/versions/${staleVersion}`));
  }

  return { changed: true, version, actionCount, skipped };
}
