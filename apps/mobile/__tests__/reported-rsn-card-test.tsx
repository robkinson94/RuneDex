import { fireEvent, render, screen } from '@testing-library/react-native';
import { ReportedRsnCard } from '@/features/character/ReportedRsnCard';
import { ThemeProvider } from '@/theme';

describe('ReportedRsnCard', () => {
  it('names both RSNs and confirms the reported one on request', async () => {
    const onConfirm = jest.fn();
    await render(
      <ThemeProvider>
        <ReportedRsnCard
          currentRsn="Synth Old"
          reportedRsn="Synth New"
          confirming={false}
          errorMessage={null}
          onConfirm={onConfirm}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(/RuneLite reports this character as “Synth New”/)).toBeTruthy();
    expect(screen.getByText(/RuneDex has it as “Synth Old”/)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Update to Synth New'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows an error when the confirmation fails', async () => {
    await render(
      <ThemeProvider>
        <ReportedRsnCard
          currentRsn="Synth Old"
          reportedRsn="Synth New"
          confirming={false}
          errorMessage="RuneLite has since reported a different name."
          onConfirm={jest.fn()}
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
