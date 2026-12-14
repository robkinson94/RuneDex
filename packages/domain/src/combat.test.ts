import { describe, expect, it } from 'vitest';
import { damageToGoal, isDamageTrainedSkill } from './combat';

describe('damageToGoal', () => {
  it('uses 4 XP per damage for melee and Ranged, rounding up', () => {
    expect(damageToGoal('attack', 428_369)).toBe(107_093);
    expect(damageToGoal('ranged', 8)).toBe(2);
  });

  it('uses 4/3 XP per damage for Hitpoints without floating-point drift', () => {
    expect(damageToGoal('hitpoints', 164_774)).toBe(123_581);
    expect(damageToGoal('hitpoints', 4)).toBe(3);
    expect(damageToGoal('hitpoints', 0)).toBe(0);
  });

  it('knows which skills are trained by damage', () => {
    expect(isDamageTrainedSkill('strength')).toBe(true);
    expect(isDamageTrainedSkill('magic')).toBe(false);
    expect(isDamageTrainedSkill('slayer')).toBe(false);
  });
});
