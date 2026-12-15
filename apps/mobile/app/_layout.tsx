import { Cinzel_600SemiBold, Cinzel_700Bold } from '@expo-google-fonts/cinzel';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuthListener } from '@/hooks/useAuthListener';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider, darkTheme } from '@/theme';

// Keep the native splash screen up until fonts are ready, so text never flashes in a fallback font.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useAuthListener();
  const status = useAuthStore((state) => state.status);
  const [fontsLoaded, fontError] = useFonts({
    Cinzel_600SemiBold,
    Cinzel_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  // A font failure must not block the app: fall back to system fonts.
  const fontsReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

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
            <Stack.Screen name="credits" options={{ presentation: 'modal' }} />
            <Stack.Screen name="dex/item/[id]" />
            <Stack.Screen name="dex/quest/[number]" />
            <Stack.Screen name="pair" options={{ presentation: 'modal' }} />
            <Stack.Screen name="goals/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="goals/[id]" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}>
            <Stack.Screen name="sign-in" />
          </Stack.Protected>
        </Stack>
      )}
    </ThemeProvider>
  );
}
