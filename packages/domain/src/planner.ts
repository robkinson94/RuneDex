import { skillGoalProgress } from './goals';
import { levelForXp, xpForLevel } from './xp';

/** One way to earn XP (structurally the contracts `SkillAction`; domain has no dependencies). */
export interface PlannerAction {
  name: string;
  label: string | null;
  level: number;
  /** XP per action, as the source states it (before outfits or boosts). */
  xp: number;
  /** Null when the source does not say. */
  members: boolean | null;
}

export type MembershipFilter = 'all' | 'freeToPlay';

export interface SkillPlanOptions {
  membership: MembershipFilter;
  /** Most options to return in each list; the full counts are still reported. */
  limit: number;
}

export interface PlannedAction {
  action: PlannerAction;
  /**
   * Actions needed if this were the only thing trained until the goal. An upper bound: new
   * unlocks on the way usually give more XP each.
   */
  actionsToGoal: number;
}

export interface UpcomingUnlock {
  action: PlannerAction;
  /** XP still needed to reach the action's level. */
  xpToUnlock: number;
}

export interface SkillPlan {
  currentLevel: number;
  targetLevel: number;
  xpRemaining: number;
  complete: boolean;
  /** Unlocked options, highest level first (a proxy for "best you can do now", not XP/hour). */
  available: PlannedAction[];
  availableCount: number;
  /** Options that unlock between now and the target, soonest first. */
  upcoming: UpcomingUnlock[];
  upcomingCount: number;
}

function allowed(action: PlannerAction, membership: MembershipFilter): boolean {
  // Unknown membership is kept for free-to-play players: we cannot say it is members-only.
  return membership === 'all' || action.members !== true;
}

/**
 * Deterministic plan for reaching a target level in one skill from catalogued actions
 * (SPEC §12). It counts actions; it does not guess XP per hour, which depends on the player.
 */
export function planSkillGoal(
  currentXp: number,
  targetLevel: number,
  actions: readonly PlannerAction[],
  options: SkillPlanOptions,
): SkillPlan {
  const progress = skillGoalProgress(currentXp, targetLevel);
  const currentLevel = levelForXp(currentXp);
  const candidates = actions.filter((action) => allowed(action, options.membership));

  const available = candidates
    .filter((action) => action.level <= currentLevel)
    .sort((a, b) => b.level - a.level || b.xp - a.xp || a.name.localeCompare(b.name))
    .map((action) => ({
      action,
      actionsToGoal: Math.ceil(progress.xpRemaining / action.xp),
    }));

  const upcoming = candidates
    .filter((action) => action.level > currentLevel && action.level <= targetLevel)
    .sort((a, b) => a.level - b.level || b.xp - a.xp || a.name.localeCompare(b.name))
    .map((action) => ({ action, xpToUnlock: xpForLevel(action.level) - currentXp }));

  return {
    currentLevel,
    targetLevel,
    xpRemaining: progress.xpRemaining,
    complete: progress.complete,
    available: available.slice(0, options.limit),
    availableCount: available.length,
    upcoming: upcoming.slice(0, options.limit),
    upcomingCount: upcoming.length,
  };
}
