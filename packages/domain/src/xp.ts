/**
 * OSRS experience curve. XP required for level L is
 *   floor( (1/4) * sum_{n=1}^{L-1} floor(n + 300 * 2^(n/7)) )
 * Verified against fixture values in xp.test.ts.
 */
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 99;
export const MAX_XP = 200_000_000;

function buildXpTable(maxLevel: number): readonly number[] {
  const table: number[] = [0, 0]; // index 0 unused; level 1 = 0 XP
  let points = 0;
  for (let level = 1; level < maxLevel; level += 1) {
    points += Math.floor(level + 300 * 2 ** (level / 7));
    table.push(Math.floor(points / 4));
  }
  return table;
}

const XP_TABLE = buildXpTable(MAX_LEVEL);

/** Total XP required to reach `level` (1–99). */
export function xpForLevel(level: number): number {
  if (!Number.isInteger(level) || level < MIN_LEVEL || level > MAX_LEVEL) {
    throw new RangeError(`Level must be an integer from ${MIN_LEVEL} to ${MAX_LEVEL}`);
  }
  return XP_TABLE[level] as number;
}

/** Level (1–99) for a given XP total. */
export function levelForXp(xp: number): number {
  if (!Number.isInteger(xp) || xp < 0 || xp > MAX_XP) {
    throw new RangeError(`XP must be an integer from 0 to ${MAX_XP}`);
  }
  let level = MIN_LEVEL;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) {
    level += 1;
  }
  return level;
}
