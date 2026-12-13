import { render, screen } from '@testing-library/react-native';
import { SkillsGrid } from '@/features/character/SkillsGrid';
import { ThemeProvider } from '@/theme';

describe('SkillsGrid', () => {
  it('shows every skill, ranked values, and unknown values honestly', async () => {
    await render(
      <ThemeProvider>
        <SkillsGrid
          skills={{
            attack: { rank: 10, level: 99, xp: 13_034_431 },
            sailing: { rank: null, level: null, xp: null },
          }}
        />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Attack, level 99, 13,034,431 XP')).toBeTruthy();
    expect(screen.getByLabelText('Sailing, unranked on the Hiscores')).toBeTruthy();
    // Skills missing from the data are unknown too, never shown as level 1.
    expect(screen.getByLabelText('Construction, unranked on the Hiscores')).toBeTruthy();
    expect(screen.queryByText('1')).toBeNull();
  });
});
