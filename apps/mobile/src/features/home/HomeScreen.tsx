import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/theme';

export function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  return (
    <Screen
      title="Home"
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          hitSlop={8}
          style={{
            minWidth: theme.minTouchTarget,
            minHeight: theme.minTouchTarget,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="person-circle-outline" size={30} color={theme.colours.textSecondary} />
        </Pressable>
      }
    >
      <EmptyState
        title="Welcome to RuneDex"
        message="Add your character on the Character tab. Your recent sessions and next goal will appear here."
      />
    </Screen>
  );
}
