import {
  SKILLS,
  SKILL_CALC_SKILLS,
  type CharacterState,
  type Goal,
  type SkillKey,
} from '@runedex/contracts';
import {
  hoursToGoal,
  isDamageTrainedSkill,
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

const compactFormat = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** One-sentence time estimate for a goal, or null when there is nothing to say. */
export function estimateText(view: GoalView): string | null {
  const { estimate, skillName } = view;
  if (!estimate) return null;
  switch (estimate.kind) {
    case 'complete':
      return 'Goal reached.';
    case 'measured':
      return `About ${formatHours(estimate.hours)} of ${skillName} at your rate this session (${compactFormat.format(estimate.xpPerHour)} XP/h). An estimate, not a promise.`;
    case 'needsSession':
      return `Train ${skillName} for a few minutes this session to estimate the time from your own rate.`;
    case 'needsSync':
      return 'Pair RuneLite to estimate time from your own sessions.';
  }
}

/** True when RuneDex can suggest training for a skill (wiki catalogue or combat damage rule). */
export function canPlanSkill(skill: SkillKey): boolean {
  return (SKILL_CALC_SKILLS as readonly SkillKey[]).includes(skill) || isDamageTrainedSkill(skill);
}
