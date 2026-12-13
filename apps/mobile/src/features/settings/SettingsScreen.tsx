import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { signOut } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';

export function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const email = useAuthStore((state) => state.user?.email ?? null);
  const [error, setError] = useState<string | null>(null);

  const onSignOut = async () => {
    setError(null);
    try {
      await signOut();
    } catch (caught) {
      setError(messageForError(caught));
    }
  };

  return (
    <Screen
      title="Settings"
      action={<Button variant="ghost" label="Done" onPress={() => router.back()} />}
    >
      <View style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xxs }}>
          <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
            Signed in as
          </Text>
          <Text style={[theme.typography.body, { color: theme.colours.textPrimary }]}>
            {email ?? 'Unknown account'}
          </Text>
        </View>
        {error ? <Banner tone="danger" message={error} /> : null}
        <Button variant="secondary" label="Sign out" onPress={onSignOut} />
        <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
          RuneDex is an independent fan project and is not affiliated with, endorsed by or sponsored
          by Jagex Ltd, RuneLite or the Old School RuneScape Wiki. Old School RuneScape is a
          trademark of Jagex Ltd.
        </Text>
      </View>
    </Screen>
  );
}
