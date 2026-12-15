import type { CharacterState, ReferenceQuest } from '@runedex/contracts';
import { effectiveCompleted, evaluateQuests, planQuest, type QuestProgress } from '@runedex/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { QuestPathView } from '@/features/quests/QuestPathView';
import { QuestRow } from '@/features/quests/QuestRow';
import { ThemeProvider } from '@/theme';
import {
  describeRequirement,
  displayStatus,
  finishedTitles,
  levelsFromState,
  observedStates,
  questName,
  searchQuests,
  statusSentence,
} from '@/utils/questView';

// Synthetic quests only.
function quest(
  title: string,
  number: string,
  requirements: ReferenceQuest['requirements'],
  extra: Partial<ReferenceQuest> = {},
): ReferenceQuest {
  return {
    title,
    number,
    members: true,
    difficulty: 'Intermediate',
    length: 'Short',
    questPoints: 1,
    series: null,
    partOf: null,
    requirements,
    ...extra,
  };
}

const QUESTS: ReferenceQuest[] = [
  quest('Synthetic Prequel', '1', [], { members: false }),
  quest('Synthetic Sequel', '2', [
    { kind: 'quest', title: 'Synthetic Prequel' },
    {
      kind: 'skill',
      skill: 'agility',
      level: 40,
      boostable: true,
      requiredToStart: false,
      note: '(47 is recommended)',
    },
    { kind: 'questPoints', points: 5 },
    { kind: 'other', text: 'The ability to defeat a level 80 synthetic monster' },
  ]),
  quest('Synthetic Saga/Part one', '3.1', [], { partOf: 'Synthetic Saga' }),
];

function progress(completed: string[], agility: number | null): QuestProgress {
  return { levels: { agility }, completed: effectiveCompleted(QUESTS, new Set(completed)) };
}

describe('quest view helpers', () => {
  it('keeps unranked skills unknown rather than level 1', () => {
    const state = {
      skills: {
        agility: { rank: null, level: null, xp: null },
        mining: { rank: 5, level: 40, xp: 37_224 },
      },
    } as unknown as CharacterState;
    const levels = levelsFromState(state);
    expect(levels.agility).toBeNull();
    expect(levels.mining).toBe(40);
    expect(levelsFromState(null).attack).toBeNull();
  });

  it('names parts by their own name', () => {
    expect(questName(QUESTS[2] as ReferenceQuest)).toEqual({
      name: 'Part one',
      partOf: 'Synthetic Saga',
    });
    expect(questName(QUESTS[0] as ReferenceQuest)).toEqual({
      name: 'Synthetic Prequel',
      partOf: null,
    });
  });

  it('searches by name and filters by status', () => {
    const evaluations = evaluateQuests(QUESTS, progress(['Synthetic Prequel'], 50));
    expect(searchQuests(QUESTS, 'sequel', 'all', evaluations).map((entry) => entry.number)).toEqual(
      ['2'],
    );
    expect(searchQuests(QUESTS, '', 'done', evaluations).map((entry) => entry.number)).toEqual([
      '1',
    ]);
    // Five quest points are needed and only one is earned, so the sequel is locked.
    expect(searchQuests(QUESTS, '', 'ready', evaluations).map((entry) => entry.number)).toEqual([
      '3.1',
    ]);
  });

  it('describes each requirement in plain English', () => {
    const evaluation = evaluateQuests(QUESTS, progress(['Synthetic Prequel'], 30)).get(
      'Synthetic Sequel',
    );
    const texts = evaluation?.requirements.map((entry) => describeRequirement(entry));
    expect(texts).toEqual([
      { title: 'Synthetic Prequel', detail: 'Done' },
      {
        title: 'Level 40 Agility',
        detail: 'You have 30 · boostable · not needed to start · (47 is recommended)',
      },
      { title: '5 quest points', detail: 'You have 1 from quests done' },
      { title: 'The ability to defeat a level 80 synthetic monster', detail: null },
    ]);
    expect(evaluation && statusSentence(evaluation)).toBe('2 requirements not met yet.');
  });
});

describe('synced quest states', () => {
  it('lets RuneLite win for the quests it reports and marks fill in the rest', () => {
    const observed = observedStates({
      quests: [
        { title: 'Synthetic Prequel', state: 'notStarted' },
        { title: 'Synthetic Sequel', state: 'finished' },
      ],
      observedAt: '2026-12-15T09:00:00.000Z',
    });
    const finished = finishedTitles(
      new Set(['Synthetic Prequel', 'Synthetic Unreported']),
      observed,
    );
    expect([...finished].sort()).toEqual(['Synthetic Sequel', 'Synthetic Unreported']);
    expect([...finishedTitles(new Set(['Synthetic Prequel']), null)]).toEqual([
      'Synthetic Prequel',
    ]);
  });

  it('shows started quests as started unless they are done', () => {
    expect(displayStatus('blocked', true)).toBe('inProgress');
    expect(displayStatus('done', true)).toBe('done');
    expect(displayStatus('ready', false)).toBe('ready');
  });

  it('says "not done" for synced quests instead of "not marked as done"', () => {
    const evaluation = evaluateQuests(QUESTS, progress([], 50)).get('Synthetic Sequel');
    const prerequisite = evaluation?.requirements[0];
    if (!prerequisite) throw new Error('Expected a requirement');
    expect(describeRequirement(prerequisite, () => true).detail).toBe('Not done');
    expect(describeRequirement(prerequisite).detail).toBe('Not marked as done');
  });
});

describe('QuestRow', () => {
  it('labels the quest with its details and status', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <QuestRow quest={QUESTS[2] as ReferenceQuest} status="ready" onPress={onPress} />
      </ThemeProvider>,
    );
    const row = screen.getByLabelText(
      'Part one. Part of Synthetic Saga · Members · Intermediate · 1 QP. Can start.',
    );
    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledWith(QUESTS[2]);
  });
});

describe('QuestPathView', () => {
  it('lists earlier quests, level gaps and quest points, and opens quests', async () => {
    const onOpenQuest = jest.fn();
    const path = planQuest('Synthetic Sequel', QUESTS, progress([], null));
    if (!path) throw new Error('Expected a path');
    await render(
      <ThemeProvider>
        <QuestPathView path={path} onOpenQuest={onOpenQuest} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Quests to do first')).toBeTruthy();
    expect(screen.getByText('Level 40 Agility')).toBeTruthy();
    expect(
      screen.getByText('Your level is unknown · for Synthetic Sequel · boostable'),
    ).toBeTruthy();
    expect(
      screen.getByText('You have 0; the quests above give 1 more, so you need 4 from other quests'),
    ).toBeTruthy();
    expect(screen.getByText(/1 text requirement on the way/)).toBeTruthy();
    fireEvent.press(screen.getByText('1. Synthetic Prequel'));
    expect(onOpenQuest).toHaveBeenCalledWith('Synthetic Prequel');
  });

  it('shows nothing when the quest can be started', async () => {
    const path = planQuest('Synthetic Prequel', QUESTS, progress([], null));
    if (!path) throw new Error('Expected a path');
    await render(
      <ThemeProvider>
        <QuestPathView path={path} onOpenQuest={jest.fn()} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Quests to do first')).toBeNull();
  });
});
