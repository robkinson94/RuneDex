import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SignInScreen } from '@/features/auth/SignInScreen';
import { createAccount, signIn } from '@/services/authService';
import { ThemeProvider } from '@/theme';

// Mocked so tests never touch Firebase.
jest.mock('@/services/authService', () => ({
  signIn: jest.fn().mockResolvedValue(undefined),
  createAccount: jest.fn().mockResolvedValue(undefined),
  resetPassword: jest.fn().mockResolvedValue(undefined),
}));

async function renderScreen() {
  await render(
    <ThemeProvider>
      <SignInScreen />
    </ThemeProvider>,
  );
}

describe('SignInScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('validates before calling Firebase', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not-an-email');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'short');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address')).toBeTruthy();
    expect(screen.getByText('Use at least 8 characters')).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('signs in with valid details', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'synthetic@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'correct horse');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith('synthetic@example.com', 'correct horse'),
    );
  });

  it('switches to account creation', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'New here? Create an account' }));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'synthetic@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'correct horse');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(createAccount).toHaveBeenCalled());
  });
});
