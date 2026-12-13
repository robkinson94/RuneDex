import { z } from 'zod';

/**
 * OSRS skills in Hiscores order (verified against index_lite.json on 13 December 2026,
 * which lists Overall followed by these 24 skills). Display names match the Hiscores `name` field.
 */
export const SKILLS = [
  { key: 'attack', name: 'Attack' },
  { key: 'defence', name: 'Defence' },
  { key: 'strength', name: 'Strength' },
  { key: 'hitpoints', name: 'Hitpoints' },
  { key: 'ranged', name: 'Ranged' },
  { key: 'prayer', name: 'Prayer' },
  { key: 'magic', name: 'Magic' },
  { key: 'cooking', name: 'Cooking' },
  { key: 'woodcutting', name: 'Woodcutting' },
  { key: 'fletching', name: 'Fletching' },
  { key: 'fishing', name: 'Fishing' },
  { key: 'firemaking', name: 'Firemaking' },
  { key: 'crafting', name: 'Crafting' },
  { key: 'smithing', name: 'Smithing' },
  { key: 'mining', name: 'Mining' },
  { key: 'herblore', name: 'Herblore' },
  { key: 'agility', name: 'Agility' },
  { key: 'thieving', name: 'Thieving' },
  { key: 'slayer', name: 'Slayer' },
  { key: 'farming', name: 'Farming' },
  { key: 'runecraft', name: 'Runecraft' },
  { key: 'hunter', name: 'Hunter' },
  { key: 'construction', name: 'Construction' },
  { key: 'sailing', name: 'Sailing' },
] as const;

export type SkillKey = (typeof SKILLS)[number]['key'];

export const SKILL_KEYS = SKILLS.map((skill) => skill.key) as [SkillKey, ...SkillKey[]];

export const skillKeySchema = z.enum(SKILL_KEYS);
