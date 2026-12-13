import { describe, expect, it } from 'vitest';
import { levelForXp, xpForLevel } from './xp';

// Synthetic fixture: canonical OSRS thresholds.
const THRESHOLDS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [2, 83],
  [10, 1_154],
  [50, 101_333],
  [70, 737_627],
  [92, 6_517_253],
  [99, 13_034_431],
];

describe('xpForLevel', () => {
  it.each(THRESHOLDS)('level %i requires %i XP', (level, xp) => {
    expect(xpForLevel(level)).toBe(xp);
  });

  it.each([0, 100, 1.5, Number.NaN])('rejects level %s', (level) => {
    expect(() => xpForLevel(level)).toThrow(RangeError);
  });
});

describe('levelForXp', () => {
  it.each(THRESHOLDS)('exactly the threshold for level %i', (level, xp) => {
    expect(levelForXp(xp)).toBe(level);
  });

  it('stays on the lower level one XP below a threshold', () => {
    expect(levelForXp(82)).toBe(1);
    expect(levelForXp(13_034_430)).toBe(98);
  });

  it('caps at 99 up to the 200m XP limit', () => {
    expect(levelForXp(200_000_000)).toBe(99);
  });

  it.each([-1, 200_000_001, 1.5])('rejects XP %s', (xp) => {
    expect(() => levelForXp(xp)).toThrow(RangeError);
  });
});
