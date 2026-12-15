import { describe, expect, it } from 'vitest';
import {
  RUNELITE_QUEST_TITLE_ALIASES,
  questMarksSchema,
  questRequirementSchema,
  questTitleForRuneLiteName,
  referenceQuestSchema,
} from './quests';

const quest = {
  title: 'Synthetic Quest',
  number: '100.1',
  members: true,
  difficulty: 'Intermediate',
  length: 'Short',
  questPoints: 1,
  series: null,
  partOf: null,
  requirements: [
    {
      kind: 'skill',
      skill: 'agility',
      level: 35,
      boostable: true,
      requiredToStart: null,
      note: null,
    },
    { kind: 'quest', title: 'Synthetic Prequel' },
    { kind: 'questPoints', points: 32 },
    { kind: 'other', text: 'The ability to defeat a level 50 synthetic monster' },
  ],
};

describe('quest contracts', () => {
  it('accepts every requirement kind and sub-quest numbers', () => {
    expect(referenceQuestSchema.parse(quest)).toEqual(quest);
  });

  it('keeps unknown requirements distinct from none', () => {
    expect(referenceQuestSchema.parse({ ...quest, requirements: null }).requirements).toBeNull();
    expect(referenceQuestSchema.parse({ ...quest, requirements: [] }).requirements).toEqual([]);
  });

  it('rejects unknown skills, impossible levels and malformed numbers', () => {
    const skill = { ...quest.requirements[0] };
    expect(questRequirementSchema.safeParse({ ...skill, skill: 'combat' }).success).toBe(false);
    expect(questRequirementSchema.safeParse({ ...skill, level: 100 }).success).toBe(false);
    expect(referenceQuestSchema.safeParse({ ...quest, number: 'one' }).success).toBe(false);
  });

  it('limits marked quests', () => {
    const many = Array.from({ length: 501 }, (_, index) => `Quest ${index}`);
    expect(questMarksSchema.safeParse({ completed: many, updatedAt: null }).success).toBe(false);
  });
});

describe('RuneLite quest names', () => {
  it('maps Recipe for Disaster parts to wiki titles and keeps other names', () => {
    expect(questTitleForRuneLiteName('Recipe for Disaster - Wartface & Bentnoze')).toBe(
      'Recipe for Disaster/Freeing the Goblin generals',
    );
    expect(questTitleForRuneLiteName('Animal Magnetism')).toBe('Animal Magnetism');
    expect(Object.keys(RUNELITE_QUEST_TITLE_ALIASES)).toHaveLength(10);
  });
});
