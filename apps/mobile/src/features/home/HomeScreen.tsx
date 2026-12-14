import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { GoalCard } from '@/features/progress/GoalCard';
import { useGoals } from '@/hooks/useGoals';
import { useNow } from '@/hooks/useNow';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { useTheme } from '@/theme';
import { nextGoal } from '@/utils/nextGoal';

export function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(15_000);
  const character = useSelectedCharacter();
  const characterId = character.status === 'ready' ? character.character.id : null;
  const goals = useGoals(characterId);
  const next =
    character.status === 'ready' && goals.status === 'ready'
      ? nextGoal(goals.goals, character.state, now)
      : null;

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
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      >
        {character.status === 'empty' ? (
          <EmptyState
            title="Welcome to RuneDex"
            message="Add your character on the Character tab to see your progress here."
          />
        ) : null}
        {character.status === 'ready' ? (
          <View style={{ gap: theme.spacing.xs }}>
            <Text
              accessibilityRole="header"
              style={[theme.typography.subtitle, { color: theme.colours.textPrimary }]}
            >
              Next goal
            </Text>
            {next ? (
              <GoalCard
                view={next}
                onPlan={(id) => router.push({ pathname: '/goals/[id]', params: { id } })}
              />
            ) : (
              <EmptyState
                title={
                  goals.status === 'ready' && goals.goals.length > 0
                    ? 'All goals reached'
                    : 'No goal set'
                }
                message="Set a target level on the Progress tab."
              />
            )}
            <Button
              variant="secondary"
              label="See all goals"
              onPress={() => router.push('/progress')}
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
