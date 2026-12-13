import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AddCharacterForm } from '@/features/character/AddCharacterForm';
import { ThemeProvider } from '@/theme';

function renderForm(
  onSubmit = jest.fn().mockResolvedValue(undefined),
  errorMessage: string | null = null,
) {
  return render(
    <ThemeProvider>
      <AddCharacterForm onSubmit={onSubmit} errorMessage={errorMessage} />
    </ThemeProvider>,
  );
}

describe('AddCharacterForm', () => {
  it('rejects invalid names without submitting', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);
    await fireEvent.changeText(screen.getByLabelText('RuneScape name'), 'bad!name');
    await fireEvent.press(screen.getByRole('button', { name: 'Look up character' }));

    expect(
      await screen.findByText('Use only letters, numbers, spaces, hyphens and underscores'),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a trimmed name with the chosen account type', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    await renderForm(onSubmit);
    await fireEvent.changeText(screen.getByLabelText('RuneScape name'), '  Synth Hero ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Ironman' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Look up character' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({ rsn: 'Synth Hero', accountType: 'ironman' });
  });

  it('shows a server error', async () => {
    await renderForm(jest.fn(), 'We could not find that name on the Hiscores.');
    expect(screen.getByText('We could not find that name on the Hiscores.')).toBeTruthy();
  });
});
