import { planSkillGoal, type PlannerAction } from '@runedex/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { CombatPlanView } from '@/features/progress/CombatPlanView';
import { SkillPlanView } from '@/features/progress/SkillPlanView';
import { ThemeProvider } from '@/theme';

// Synthetic catalogue; 273,742 XP is level 60 and level 70 needs 737,627.
const actions: PlannerAction[] = [
  { name: 'Synthetic log', label: null, level: 1, xp: 25, members: false },
  { name: 'Synthetic yew', label: null, level: 60, xp: 175, members: false },
  { name: 'Synthetic camphor', label: 'Camphor (variant)', level: 66, xp: 143.5, members: true },
];

async function renderPlan(limit = 8, onShowAll = jest.fn()) {
  const plan = planSkillGoal(273_742, 70, actions, { membership: 'all', limit });
  await render(
    <ThemeProvider>
      <SkillPlanView
        skillName="Woodcutting"
        plan={plan}
        estimate={null}
        membership="all"
        onMembershipChange={jest.fn()}
        showAll={false}
        onShowAll={onShowAll}
        freshnessLabel="Updated 1 hour ago"
      />
    </ThemeProvider>,
  );
}

describe('SkillPlanView', () => {
  it('shows XP to go, unlocked options with counts and unlocks on the way', async () => {
    await renderPlan();
    expect(screen.getByText('463,885 XP')).toBeTruthy();
    expect(
      screen.getByLabelText('Synthetic yew, level 60, 175 XP each. About 2,651 to reach the goal.'),
    ).toBeTruthy();
    expect(screen.getByText('Camphor (variant)')).toBeTruthy();
    expect(screen.getByText(/Old School RuneScape Wiki skill calculators/)).toBeTruthy();
  });

  it('opens the wiki page named after the action', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderPlan();
    fireEvent.press(screen.getByText('Camphor (variant)'));
    expect(openURL).toHaveBeenCalledWith('https://oldschool.runescape.wiki/w/Synthetic_camphor');
    openURL.mockRestore();
  });

  it('offers the rest of the list when it is cut short', async () => {
    const onShowAll = jest.fn();
    await renderPlan(1, onShowAll);
    fireEvent.press(screen.getByText('Show all 2'));
    expect(onShowAll).toHaveBeenCalledTimes(1);
  });
});

describe('CombatPlanView', () => {
  it('turns XP into damage to deal at the verified rate', async () => {
    await render(
      <ThemeProvider>
        <CombatPlanView
          skill="hitpoints"
          skillName="Hitpoints"
          currentLevel={79}
          targetLevel={80}
          xpRemaining={164_774}
          estimate={null}
        />
      </ThemeProvider>,
    );
    // 164,774 XP at 1⅓ XP per damage = 123,580.5, rounded up.
    expect(screen.getByText('123,581')).toBeTruthy();
    expect(screen.getByText(/each point of damage gives 1⅓ Hitpoints XP/)).toBeTruthy();
  });
});
