import { describe, expect, it } from 'vitest';
import { hoursToGoal, measuredXpRate, skillGoalProgress } from './goals';

describe('skillGoalProgress', () => {
  it('reports XP remaining to a target level', () => {
    expect(skillGoalProgress(1_475_581, 80)).toEqual({
      targetLevel: 80,
      targetXp: 1_986_068,
      currentXp: 1_475_581,
      xpRemaining: 510_487,
      fraction: 1_475_581 / 1_986_068,
      complete: false,
    });
  });

  it('is complete at or past the target', () => {
    expect(skillGoalProgress(13_034_431, 99)).toMatchObject({
      xpRemaining: 0,
      fraction: 1,
      complete: true,
    });
    expect(skillGoalProgress(2_000_000, 80)).toMatchObject({ xpRemaining: 0, complete: true });
  });

  it('reflects the exponential curve: level 92 is about half of 99', () => {
    expect(skillGoalProgress(6_517_253, 99).fraction).toBeCloseTo(0.5, 2);
  });

  it.each([-1, 1.5, 200_000_001])('rejects XP %s', (xp) => {
    expect(() => skillGoalProgress(xp, 50)).toThrow(RangeError);
  });

  it('rejects an invalid target level', () => {
    expect(() => skillGoalProgress(0, 100)).toThrow(RangeError);
  });
});

describe('measuredXpRate', () => {
  const minutes = (n: number) => n * 60_000;

  it('projects XP per hour from a representative sample', () => {
    expect(measuredXpRate(10_000, minutes(30))).toEqual({
      xpPerHour: 20_000,
      sampleMs: minutes(30),
      sampleXp: 10_000,
    });
  });

  it('refuses to project from short or tiny samples', () => {
    expect(measuredXpRate(10_000, minutes(4))).toBeNull();
    expect(measuredXpRate(999, minutes(60))).toBeNull();
  });
});

describe('hoursToGoal', () => {
  it('divides remaining XP by the rate', () => {
    expect(hoursToGoal(50_000, 20_000)).toBe(2.5);
  });

  it('is zero when complete and null without a rate', () => {
    expect(hoursToGoal(0, 0)).toBe(0);
    expect(hoursToGoal(10, 0)).toBeNull();
  });
});
