import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useAuthListener } from '@/hooks/useAuthListener';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider, darkTheme } from '@/theme';

export default function RootLayout() {
  useAuthListener();
  const status = useAuthStore((state) => state.status);

  return (
    <ThemeProvider>
      <StatusBar style="light" />
      {status === 'loading' ? (
        <View
          accessibilityLabel="Loading RuneDex"
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: darkTheme.colours.background,
          }}
        >
          <ActivityIndicator color={darkTheme.colours.accent} />
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: darkTheme.colours.background },
          }}
        >
          <Stack.Protected guard={status === 'signedIn'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
            <Stack.Screen name="dex/item/[id]" />
            <Stack.Screen name="pair" options={{ presentation: 'modal' }} />
            <Stack.Screen name="goals/new" options={{ presentation: 'modal' }} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
      )}
    </ThemeProvider>
  );
}
