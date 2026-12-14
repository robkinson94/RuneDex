import { MAX_LEVEL, MAX_XP, xpForLevel } from './xp';

export interface SkillGoalProgress {
  targetLevel: number;
  targetXp: number;
  currentXp: number;
  xpRemaining: number;
  /** 0–1 progress from the start of the current level band towards the target. */
  fraction: number;
  complete: boolean;
}

/**
 * Progress towards a target level. Fraction is measured from XP 0, so it reflects the whole
 * journey (OSRS XP is exponential: level 92 is roughly half of level 99).
 */
export function skillGoalProgress(currentXp: number, targetLevel: number): SkillGoalProgress {
  if (!Number.isInteger(currentXp) || currentXp < 0 || currentXp > MAX_XP) {
    throw new RangeError(`XP must be an integer from 0 to ${MAX_XP}`);
  }
  const targetXp = xpForLevel(targetLevel);
  const xpRemaining = Math.max(0, targetXp - currentXp);
  return {
    targetLevel,
    targetXp,
    currentXp,
    xpRemaining,
    fraction: targetXp === 0 ? 1 : Math.min(1, currentXp / targetXp),
    complete: xpRemaining === 0,
  };
}

/** Below these, a session rate is too noisy to project from (SPEC §12: representative rates). */
export const MIN_RATE_SAMPLE_MS = 5 * 60 * 1000;
export const MIN_RATE_SAMPLE_XP = 1_000;

export interface MeasuredRate {
  xpPerHour: number;
  sampleMs: number;
  sampleXp: number;
}

/** XP per hour measured over a session, or null when the sample is not representative. */
export function measuredXpRate(xpGained: number, elapsedMs: number): MeasuredRate | null {
  if (elapsedMs < MIN_RATE_SAMPLE_MS || xpGained < MIN_RATE_SAMPLE_XP) return null;
  return {
    xpPerHour: Math.round((xpGained / elapsedMs) * 3_600_000),
    sampleMs: elapsedMs,
    sampleXp: xpGained,
  };
}

/** Hours of play needed at a given rate; null when there is no positive rate. */
export function hoursToGoal(xpRemaining: number, xpPerHour: number): number | null {
  if (xpRemaining <= 0) return 0;
  if (!(xpPerHour > 0)) return null;
  return xpRemaining / xpPerHour;
}

export const MIN_GOAL_LEVEL = 2;
export const MAX_GOAL_LEVEL = MAX_LEVEL;
