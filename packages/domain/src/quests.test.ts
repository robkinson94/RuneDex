import { describe, expect, it } from 'vitest';
import {
  effectiveCompleted,
  evaluateQuest,
  evaluateQuests,
  findMissingPrerequisites,
  findQuestCycles,
  planQuest,
  questPointsEarned,
  totalQuestPoints,
  type PlannerQuest,
  type QuestProgress,
  type QuestRequirementInput,
} from './quests';

// Synthetic quests only.
function skill(
  name: string,
  level: number,
  boostable: boolean | null = false,
): QuestRequirementInput {
  return { kind: 'skill', skill: name, level, boostable, requiredToStart: true, note: null };
}

function quest(
  title: string,
  requirements: QuestRequirementInput[] | null,
  questPoints = 1,
  partOf: string | null = null,
): PlannerQuest {
  return { title, members: true, questPoints, partOf, requirements };
}

const needs = (title: string): QuestRequirementInput => ({ kind: 'quest', title });

const QUESTS: PlannerQuest[] = [
  quest('Alpha', []),
  quest('Beta', [needs('Alpha'), skill('agility', 20)], 2),
  quest('Gamma', [needs('Alpha'), skill('mining', 30, true)]),
  quest(
    'Delta',
    [
      needs('Beta'),
      needs('Gamma'),
      skill('agility', 40),
      { kind: 'other', text: 'Defeat a level 80 synthetic' },
    ],
    3,
  ),
  quest('Epsilon', [{ kind: 'questPoints', points: 5 }, needs('Delta')]),
  quest('Saga', [needs('Saga/One'), needs('Saga/Two')], 10),
  quest('Saga/One', [skill('cooking', 10)], 1, 'Saga'),
  quest('Saga/Two', [needs('Saga/One')], 1, 'Saga'),
  quest('Mystery', null),
];

function progress(completed: string[], levels: QuestProgress['levels'] = {}): QuestProgress {
  return { levels, completed: effectiveCompleted(QUESTS, new Set(completed)) };
}

describe('completion and quest points', () => {
  it('derives quests in parts in both directions', () => {
    expect([...effectiveCompleted(QUESTS, new Set(['Saga']))].sort()).toEqual([
      'Saga',
      'Saga/One',
      'Saga/Two',
    ]);
    expect(effectiveCompleted(QUESTS, new Set(['Saga/One', 'Saga/Two'])).has('Saga')).toBe(true);
    expect(effectiveCompleted(QUESTS, new Set(['Saga/One'])).has('Saga')).toBe(false);
  });

  it('counts a quest in parts through its parts only', () => {
    expect(questPointsEarned(QUESTS, effectiveCompleted(QUESTS, new Set(['Saga'])))).toBe(2);
    expect(questPointsEarned(QUESTS, new Set(['Alpha', 'Beta']))).toBe(3);
    expect(totalQuestPoints(QUESTS)).toBe(1 + 2 + 1 + 3 + 1 + 1 + 1 + 1);
  });
});

describe('evaluateQuest', () => {
  it('is ready when every checkable requirement is met, ignoring text', () => {
    const evaluations = evaluateQuests(
      QUESTS,
      progress(['Alpha', 'Beta', 'Gamma'], { agility: 45 }),
    );
    const delta = evaluations.get('Delta');
    expect(delta?.status).toBe('ready');
    expect(delta?.uncheckedCount).toBe(1);
    expect(delta?.requirements.map((entry) => entry.status)).toEqual([
      'met',
      'met',
      'met',
      'unchecked',
    ]);
  });

  it('is blocked by an unmet level or an unmarked quest', () => {
    const evaluations = evaluateQuests(QUESTS, progress(['Alpha'], { agility: 10, mining: 50 }));
    expect(evaluations.get('Beta')).toMatchObject({
      status: 'blocked',
      requirements: [
        { status: 'met', current: null },
        { status: 'unmet', current: 10 },
      ],
    });
    expect(evaluations.get('Gamma')?.status).toBe('ready');
    expect(evaluations.get('Alpha')?.status).toBe('done');
  });

  it('is unknown when a level is unknown or requirements are missing', () => {
    const evaluations = evaluateQuests(QUESTS, progress(['Alpha']));
    expect(evaluations.get('Beta')?.status).toBe('unknown');
    expect(evaluations.get('Mystery')?.status).toBe('unknown');
  });

  it('checks quest points against completed quests', () => {
    const evaluated = evaluateQuest(
      QUESTS[4] as PlannerQuest,
      progress(['Alpha', 'Beta', 'Gamma', 'Delta']),
      7,
    );
    expect(evaluated.requirements[0]).toEqual({
      requirement: { kind: 'questPoints', points: 5 },
      status: 'met',
      current: 7,
    });
  });
});

describe('planQuest', () => {
  it('orders unfinished prerequisites before the quests that need them', () => {
    const path = planQuest('Epsilon', QUESTS, progress([], { agility: 25, mining: 1 }));
    expect(path?.questsToDo.map((entry) => entry.title)).toEqual([
      'Alpha',
      'Beta',
      'Gamma',
      'Delta',
    ]);
    expect(path?.skillGaps).toEqual([
      { skill: 'mining', level: 30, current: 1, boostable: true, quest: 'Gamma' },
      { skill: 'agility', level: 40, current: 25, boostable: false, quest: 'Delta' },
    ]);
    expect(path?.questPoints).toEqual({ required: 5, current: 0, fromPath: 7 });
    expect(path?.uncheckedCount).toBe(1);
  });

  it('skips finished quests and their prerequisites', () => {
    const path = planQuest('Delta', QUESTS, progress(['Beta'], { agility: 50, mining: 50 }));
    expect(path?.questsToDo.map((entry) => entry.title)).toEqual(['Alpha', 'Gamma']);
    expect(path?.skillGaps).toEqual([]);
  });

  it('reports unknown levels as gaps and unknown requirements by quest', () => {
    const path = planQuest(
      'Beta',
      [
        ...QUESTS.slice(0, 1),
        quest('Beta', [needs('Alpha'), needs('Mystery'), skill('agility', 20)]),
        QUESTS[8] as PlannerQuest,
      ],
      progress([]),
    );
    expect(path?.skillGaps).toEqual([
      { skill: 'agility', level: 20, current: null, boostable: false, quest: 'Beta' },
    ]);
    expect(path?.unknownRequirements).toEqual(['Mystery']);
  });

  it('returns an empty path for a finished quest and null for an unknown one', () => {
    expect(planQuest('Saga', QUESTS, progress(['Saga']))?.questsToDo).toEqual([]);
    expect(planQuest('Nonexistent', QUESTS, progress([]))).toBeNull();
  });

  it('stops at a cycle instead of looping', () => {
    const cyclic = [quest('Loop A', [needs('Loop B')]), quest('Loop B', [needs('Loop A')])];
    expect(
      planQuest('Loop A', cyclic, { levels: {}, completed: new Set() })?.questsToDo.map(
        (entry) => entry.title,
      ),
    ).toEqual(['Loop B']);
  });
});

describe('graph checks', () => {
  it('finds cycles and missing prerequisites', () => {
    expect(findQuestCycles(QUESTS)).toEqual([]);
    const cyclic = [
      quest('Loop A', [needs('Loop B')]),
      quest('Loop B', [needs('Loop A'), needs('Ghost')]),
    ];
    expect(findQuestCycles(cyclic)).toEqual([['Loop A', 'Loop B']]);
    expect(findMissingPrerequisites(cyclic)).toEqual([{ quest: 'Loop B', missing: 'Ghost' }]);
  });
});
