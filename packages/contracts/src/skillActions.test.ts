import { describe, expect, it } from 'vitest';
import { SKILL_CALC_SKILLS, skillActionSchema, wikiPageUrl } from './skillActions';
import { SKILL_KEYS } from './skills';

describe('skill actions', () => {
  it('covers every non-combat skill except Slayer', () => {
    const missing = SKILL_KEYS.filter(
      (key) => !(SKILL_CALC_SKILLS as readonly string[]).includes(key),
    );
    expect(missing).toEqual(['attack', 'defence', 'strength', 'hitpoints', 'ranged', 'slayer']);
  });

  it('accepts fractional XP and rejects impossible levels', () => {
    const action = {
      name: 'Synthetic log',
      label: null,
      level: 15,
      xp: 37.5,
      members: false,
      category: 'Regular',
    };
    expect(skillActionSchema.parse(action)).toEqual(action);
    expect(skillActionSchema.safeParse({ ...action, level: 0 }).success).toBe(false);
    expect(skillActionSchema.safeParse({ ...action, xp: 0 }).success).toBe(false);
  });

  it('builds wiki links from names', () => {
    expect(wikiPageUrl('Yew logs')).toBe('https://oldschool.runescape.wiki/w/Yew_logs');
    expect(wikiPageUrl('Fish & chips')).toBe('https://oldschool.runescape.wiki/w/Fish_%26_chips');
  });
});
