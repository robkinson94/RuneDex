import type { CharacterState, Goal } from '@runedex/contracts';
import { render, screen } from '@testing-library/react-native';
import { addGoalFormSchema } from '@/features/progress/addGoalSchema';
import { GoalCard } from '@/features/progress/GoalCard';
import { ThemeProvider } from '@/theme';
import { canPlanSkill, describeGoal, formatHours } from '@/utils/goalView';
import { nextGoal } from '@/utils/nextGoal';

const START = '2026-12-14T00:00:00.000Z';
const at = (minutes: number) => new Date(Date.parse(START) + minutes * 60_000);

const goal = (overrides: Partial<Goal> = {}): Goal => ({
  id: 'g1',
  targetType: 'skillLevel',
  skill: 'attack',
  targetLevel: 80,
  status: 'active',
  createdAt: START,
  ...overrides,
});

function synced(overrides: Partial<CharacterState> = {}): CharacterState {
  return {
    source: 'runelite',
    observedAt: START,
    overall: { rank: null, level: null, xp: null },
    skills: {
      attack: { rank: null, level: 77, xp: 1_486_068 },
      strength: { rank: null, level: 80, xp: 2_000_000 },
    },
    inventory: [],
    equipment: [],
    connectionStatus: 'online',
    lastHeartbeatAt: START,
    session: { startedAt: START, startXp: { attack: 1_476_068, strength: 2_000_000 } },
    ...overrides,
  };
}

describe('describeGoal', () => {
  it('estimates time from the measured session rate', () => {
    // 10,000 XP in 30 minutes = 20,000 XP/h; 500,000 XP to go = 25 hours.
    const view = describeGoal(goal(), synced(), at(30));
    expect(view.progress?.xpRemaining).toBe(500_000);
    expect(view.estimate).toEqual({ kind: 'measured', hours: 25, xpPerHour: 20_000 });
  });

  it('asks for more data when the sample is too short', () => {
    expect(describeGoal(goal(), synced(), at(2)).estimate).toEqual({ kind: 'needsSession' });
  });

  it('asks for more data when that skill has not been trained this session', () => {
    const view = describeGoal(goal({ skill: 'strength', targetLevel: 85 }), synced(), at(60));
    expect(view.estimate).toEqual({ kind: 'needsSession' });
  });

  it('suggests pairing for Hiscores-only characters', () => {
    const view = describeGoal(goal(), synced({ source: 'hiscores', session: null }), at(30));
    expect(view.estimate).toEqual({ kind: 'needsSync' });
  });

  it('marks a reached goal complete', () => {
    const view = describeGoal(goal({ skill: 'strength', targetLevel: 80 }), synced(), at(30));
    expect(view.progress?.complete).toBe(true);
    expect(view.estimate).toEqual({ kind: 'complete' });
  });

  it('reports unknown progress for unranked skills instead of guessing', () => {
    const view = describeGoal(goal({ skill: 'sailing' }), synced(), at(30));
    expect(view.progress).toBeNull();
  });

  it('stops the session clock at logout', () => {
    const loggedOut = synced({
      connectionStatus: 'offline',
      lastHeartbeatAt: at(30).toISOString(),
    });
    const view = describeGoal(goal(), loggedOut, at(600));
    expect(view.estimate).toEqual({ kind: 'measured', hours: 25, xpPerHour: 20_000 });
  });
});

describe('nextGoal', () => {
  it('picks the unfinished goal closest to completion', () => {
    const goals = [
      goal({ id: 'far', targetLevel: 99 }),
      goal({ id: 'near', targetLevel: 78 }),
      goal({ id: 'done', skill: 'strength', targetLevel: 70 }),
    ];
    expect(nextGoal(goals, synced(), at(30))?.goal.id).toBe('near');
  });

  it('is null when every goal is reached', () => {
    expect(nextGoal([goal({ skill: 'strength', targetLevel: 70 })], synced(), at(30))).toBeNull();
  });
});

describe('formatHours', () => {
  it.each([
    [0.001, 'under a minute'],
    [0.5, '30 min'],
    [2, '2 h'],
    [4 + 20 / 60, '4 h 20 min'],
  ])('%s hours -> %s', (hours, text) => {
    expect(formatHours(hours)).toBe(text);
  });
});

describe('addGoalFormSchema', () => {
  it('parses a typed level', () => {
    expect(addGoalFormSchema.parse({ skill: 'attack', targetLevel: ' 85 ' })).toEqual({
      skill: 'attack',
      targetLevel: 85,
    });
  });

  it.each(['', '1', '100', 'abc', '8.5'])('rejects %j', (targetLevel) => {
    expect(addGoalFormSchema.safeParse({ skill: 'attack', targetLevel }).success).toBe(false);
  });
});

describe('GoalCard', () => {
  it('describes progress and the estimate accessibly', async () => {
    await render(
      <ThemeProvider>
        <GoalCard view={describeGoal(goal(), synced(), at(30))} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Attack 80')).toBeTruthy();
    expect(screen.getByText('500,000 XP to go')).toBeTruthy();
    expect(
      screen.getByText(/About 25 h of Attack at your rate this session \(20K XP\/h\)/),
    ).toBeTruthy();
  });
});

describe('canPlanSkill', () => {
  it('plans catalogued and damage-trained skills, but not Slayer', () => {
    expect(canPlanSkill('woodcutting')).toBe(true);
    expect(canPlanSkill('magic')).toBe(true);
    expect(canPlanSkill('attack')).toBe(true);
    expect(canPlanSkill('hitpoints')).toBe(true);
    expect(canPlanSkill('slayer')).toBe(false);
  });
});
