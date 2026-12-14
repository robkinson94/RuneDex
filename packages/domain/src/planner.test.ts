import { describe, expect, it } from 'vitest';
import { planSkillGoal, type PlannerAction } from './planner';
import { xpForLevel } from './xp';

// Synthetic catalogue; XP thresholds are the canonical table (60 = 273,742, 70 = 737,627).
const actions: PlannerAction[] = [
  { name: 'Synthetic log', label: null, level: 1, xp: 25, members: false },
  { name: 'Synthetic willow', label: null, level: 30, xp: 67.5, members: false },
  { name: 'Synthetic teak', label: null, level: 35, xp: 85, members: true },
  { name: 'Synthetic yew', label: null, level: 60, xp: 175, members: false },
  { name: 'Synthetic camphor', label: null, level: 66, xp: 143.5, members: true },
  { name: 'Synthetic mystery', label: null, level: 68, xp: 120, members: null },
  { name: 'Synthetic magic', label: null, level: 75, xp: 250, members: false },
];

describe('planSkillGoal', () => {
  it('counts actions to the goal for unlocked options, highest level first', () => {
    const plan = planSkillGoal(273_742, 70, actions, { membership: 'all', limit: 10 });
    expect(plan.currentLevel).toBe(60);
    expect(plan.xpRemaining).toBe(463_885);
    expect(plan.available.map((entry) => entry.action.name)).toEqual([
      'Synthetic yew',
      'Synthetic teak',
      'Synthetic willow',
      'Synthetic log',
    ]);
    // 463,885 / 175 = 2,650.8, rounded up: a partial action still has to be done.
    expect(plan.available[0]?.actionsToGoal).toBe(2_651);
    expect(plan.available[3]?.actionsToGoal).toBe(18_556);
  });

  it('lists unlocks between now and the target with the XP needed for each', () => {
    const plan = planSkillGoal(273_742, 70, actions, { membership: 'all', limit: 10 });
    expect(plan.upcoming).toEqual([
      { action: actions[4], xpToUnlock: xpForLevel(66) - 273_742 },
      { action: actions[5], xpToUnlock: xpForLevel(68) - 273_742 },
    ]);
    expect(plan.upcomingCount).toBe(2);
  });

  it('hides members-only options for free-to-play, keeping unknown membership', () => {
    const plan = planSkillGoal(273_742, 70, actions, { membership: 'freeToPlay', limit: 10 });
    expect(plan.available.map((entry) => entry.action.name)).not.toContain('Synthetic teak');
    expect(plan.upcoming.map((entry) => entry.action.name)).toEqual(['Synthetic mystery']);
  });

  it('limits each list but reports full counts', () => {
    const plan = planSkillGoal(273_742, 70, actions, { membership: 'all', limit: 1 });
    expect(plan.available).toHaveLength(1);
    expect(plan.availableCount).toBe(4);
  });

  it('reports a completed goal with nothing left to do', () => {
    const plan = planSkillGoal(xpForLevel(80), 70, actions, { membership: 'all', limit: 10 });
    expect(plan.complete).toBe(true);
    expect(plan.xpRemaining).toBe(0);
    expect(plan.available.every((entry) => entry.actionsToGoal === 0)).toBe(true);
    expect(plan.upcoming).toEqual([]);
  });
});
