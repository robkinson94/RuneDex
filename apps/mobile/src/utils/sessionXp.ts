import { SKILLS, type CharacterState, type SkillKey } from '@runedex/contracts';

export interface SkillGain {
  skill: SkillKey;
  name: string;
  xp: number;
}

export interface SessionXp {
  startedAt: string;
  totalGained: number;
  /** Skills with XP gained this session, largest first. */
  gains: SkillGain[];
  bySkill: Partial<Record<SkillKey, number>>;
}

/** XP gained since the current RuneLite session's login snapshot. Null without a baseline. */
export function sessionXp(state: CharacterState): SessionXp | null {
  if (!state.session) return null;
  const { startXp, startedAt } = state.session;
  const gains: SkillGain[] = [];
  const bySkill: Partial<Record<SkillKey, number>> = {};
  for (const { key, name } of SKILLS) {
    const start = startXp[key];
    const current = state.skills[key]?.xp;
    if (start == null || current == null) continue;
    const gained = current - start;
    if (gained > 0) {
      gains.push({ skill: key, name, xp: gained });
      bySkill[key] = gained;
    }
  }
  gains.sort((a, b) => b.xp - a.xp);
  return {
    startedAt,
    totalGained: gains.reduce((sum, gain) => sum + gain.xp, 0),
    gains,
    bySkill,
  };
}
