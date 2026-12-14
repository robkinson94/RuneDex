import { SKILLS, type CharacterState, type Goal, type SkillKey } from '@runedex/contracts';
import {
  hoursToGoal,
  measuredXpRate,
  skillGoalProgress,
  type SkillGoalProgress,
} from '@runedex/domain';

const SKILL_NAMES = new Map<SkillKey, string>(SKILLS.map(({ key, name }) => [key, name]));

export type GoalEstimate =
  | { kind: 'complete' }
  | { kind: 'measured'; hours: number; xpPerHour: number }
  /** RuneLite-synced, but this session has not produced a representative sample yet. */
  | { kind: 'needsSession' }
  /** Hiscores only: no session data to measure from. */
  | { kind: 'needsSync' };

export interface GoalView {
  goal: Goal;
  skillName: string;
  currentLevel: number | null;
  /** Null when the skill's XP is unknown (for example unranked on the Hiscores). */
  progress: SkillGoalProgress | null;
  estimate: GoalEstimate | null;
}

/**
 * Combines a goal with the character's latest state. Time estimates use only the player's own
 * measured rate this session (SPEC §12): no invented XP rates.
 */
export function describeGoal(goal: Goal, state: CharacterState | null, now: Date): GoalView {
  const skillName = SKILL_NAMES.get(goal.skill) ?? goal.skill;
  const skill = state?.skills[goal.skill];
  if (!state || !skill || skill.xp == null) {
    return { goal, skillName, currentLevel: skill?.level ?? null, progress: null, estimate: null };
  }

  const progress = skillGoalProgress(skill.xp, goal.targetLevel);
  if (progress.complete) {
    return { goal, skillName, currentLevel: skill.level, progress, estimate: { kind: 'complete' } };
  }
  if (state.source !== 'runelite' || !state.session) {
    return {
      goal,
      skillName,
      currentLevel: skill.level,
      progress,
      estimate: { kind: 'needsSync' },
    };
  }

  const startXp = state.session.startXp[goal.skill];
  const end =
    state.connectionStatus === 'offline' && state.lastHeartbeatAt
      ? new Date(state.lastHeartbeatAt).getTime()
      : now.getTime();
  const elapsed = end - new Date(state.session.startedAt).getTime();
  const rate = startXp == null ? null : measuredXpRate(skill.xp - startXp, elapsed);
  const hours = rate ? hoursToGoal(progress.xpRemaining, rate.xpPerHour) : null;

  return {
    goal,
    skillName,
    currentLevel: skill.level,
    progress,
    estimate:
      rate && hours !== null
        ? { kind: 'measured', hours, xpPerHour: rate.xpPerHour }
        : { kind: 'needsSession' },
  };
}

/** "4 h 20 min", "35 min", "under a minute". */
export function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes < 1) return 'under a minute';
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (wholeHours === 0) return `${minutes} min`;
  return minutes === 0 ? `${wholeHours} h` : `${wholeHours} h ${minutes} min`;
}
