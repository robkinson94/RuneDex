import {
  SKILLS,
  hiscoresSnapshotSchema,
  type HiscoresOverall,
  type HiscoresSkill,
  type HiscoresSnapshot,
  type RawHiscoresResponse,
  type SkillKey,
} from '@runedex/contracts';
import { ProviderError } from '../errors';

const OVERALL_NAME = 'Overall';
const SKILL_KEY_BY_NAME = new Map<string, SkillKey>(SKILLS.map(({ key, name }) => [name, key]));

interface RawRankedValue {
  rank: number;
  level: number;
  xp: number;
}

/** Unranked entries (rank -1) carry placeholder level/XP values, so all three become unknown. */
function toKnownValues(raw: RawRankedValue): HiscoresOverall {
  if (raw.rank <= 0) return { rank: null, level: null, xp: null };
  return {
    rank: raw.rank,
    level: raw.level >= 0 ? raw.level : null,
    xp: raw.xp >= 0 ? raw.xp : null,
  };
}

/**
 * Maps the raw Hiscores response to RuneDex's snapshot by skill name, never by position.
 * Unknown skills are reported (additive drift); a missing known skill is a schema change.
 */
export function normaliseHiscores(raw: RawHiscoresResponse, fetchedAt: Date): HiscoresSnapshot {
  let overall: HiscoresOverall | null = null;
  const skills: Partial<Record<SkillKey, HiscoresSkill>> = {};
  const unrecognisedSkills: string[] = [];

  for (const entry of raw.skills) {
    if (entry.name === OVERALL_NAME) {
      overall = toKnownValues(entry);
      continue;
    }
    const key = SKILL_KEY_BY_NAME.get(entry.name);
    if (key === undefined) {
      unrecognisedSkills.push(entry.name);
      continue;
    }
    skills[key] = toKnownValues(entry);
  }

  const missing = SKILLS.filter(({ key }) => skills[key] === undefined).map(({ name }) => name);
  if (overall === null || missing.length > 0) {
    throw new ProviderError(
      'schemaChanged',
      `Hiscores response is missing expected skills: ${[...(overall ? [] : [OVERALL_NAME]), ...missing].join(', ')}`,
    );
  }

  const result = hiscoresSnapshotSchema.safeParse({
    rsn: raw.name,
    overall,
    skills,
    unrecognisedSkills,
    fetchedAt: fetchedAt.toISOString(),
  });
  if (!result.success) {
    throw new ProviderError('schemaChanged', 'Hiscores values are outside expected bounds', {
      cause: result.error,
    });
  }
  return result.data;
}
