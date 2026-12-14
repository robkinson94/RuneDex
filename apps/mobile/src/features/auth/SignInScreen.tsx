import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Divider } from '@/components/Divider';
import { TextField } from '@/components/TextField';
import { createAccount, resetPassword, signIn } from '@/services/authService';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';
import { signInSchema, type SignInValues } from './signInSchema';

type Mode = 'signIn' | 'createAccount';

interface Feedback {
  tone: 'info' | 'danger';
  message: string;
}

export function SignInScreen() {
  const theme = useTheme();
  const { colours } = theme;
  const [mode, setMode] = useState<Mode>('signIn');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFeedback(null);
    try {
      if (mode === 'signIn') await signIn(email, password);
      else await createAccount(email, password);
    } catch (error) {
      setFeedback({ tone: 'danger', message: messageForError(error) });
    }
  });

  const onResetPassword = async () => {
    const email = getValues('email').trim();
    if (!email) {
      setFeedback({
        tone: 'info',
        message: 'Enter your email above, then tap “Forgot password?”.',
      });
      return;
    }
    try {
      await resetPassword(email);
    } catch {
      // Same message either way so we never reveal whether an account exists.
    }
    setFeedback({
      tone: 'info',
      message: 'If that email has an account, a reset link is on its way.',
    });
  };

  const isSignIn = mode === 'signIn';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colours.background }]}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { padding: theme.spacing.lg, gap: theme.spacing.lg },
          ]}
        >
          <View style={{ gap: theme.spacing.xs }}>
            <Text
              accessibilityRole="header"
              style={[theme.typography.display, { color: colours.accent }]}
            >
              RuneDex
            </Text>
            <Divider />
            <Text style={[theme.typography.subtitle, { color: colours.textPrimary }]}>
              Discover more. Train smarter. Progress further.
            </Text>
          </View>

          <View style={{ gap: theme.spacing.md }}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  error={errors.email?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  secureTextEntry
                  autoComplete={isSignIn ? 'current-password' : 'new-password'}
                  textContentType={isSignIn ? 'password' : 'newPassword'}
                  error={errors.password?.message}
                />
              )}
            />
            {feedback ? <Banner tone={feedback.tone} message={feedback.message} /> : null}
            <Button
              label={isSignIn ? 'Sign in' : 'Create account'}
              onPress={onSubmit}
              loading={isSubmitting}
            />
            <Button
              variant="ghost"
              label={isSignIn ? 'New here? Create an account' : 'Already have an account? Sign in'}
              onPress={() => {
                setFeedback(null);
                setMode(isSignIn ? 'createAccount' : 'signIn');
              }}
            />
            {isSignIn ? (
              <Button variant="ghost" label="Forgot password?" onPress={onResetPassword} />
            ) : null}
          </View>

          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            RuneDex never asks for your RuneScape or Jagex password. It is an independent fan
            project and is not affiliated with Jagex, RuneLite or the Old School RuneScape Wiki.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
});
