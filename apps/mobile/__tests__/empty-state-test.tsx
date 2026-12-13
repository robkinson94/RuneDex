import { render, screen } from '@testing-library/react-native';
import { EmptyState } from '@/components/EmptyState';
import { ThemeProvider } from '@/theme';

describe('EmptyState', () => {
  it('renders its title and message with a combined accessibility label', async () => {
    await render(
      <ThemeProvider>
        <EmptyState title="No character yet" message="Look up your character to begin." />
      </ThemeProvider>,
    );

    expect(screen.getByText('No character yet')).toBeTruthy();
    expect(
      screen.getByLabelText('No character yet. Look up your character to begin.'),
    ).toBeTruthy();
  });
});
