import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { useGoals } from '@/hooks/useGoals';
import { useNow } from '@/hooks/useNow';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { deleteGoal } from '@/services/goalService';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';
import { describeGoal } from '@/utils/goalView';
import { GoalCard } from './GoalCard';

export function ProgressScreen() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(15_000);
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const character = useSelectedCharacter();
  const characterId = character.status === 'ready' ? character.character.id : null;
  const goals = useGoals(characterId);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addGoal = (
    <Button variant="ghost" label="Add goal" onPress={() => router.push('/goals/new')} />
  );

  if (character.status === 'empty') {
    return (
      <Screen title="Progress">
        <EmptyState
          title="No character yet"
          message="Add your character on the Character tab, then set goals here."
        />
      </Screen>
    );
  }
  if (
    character.status === 'loading' ||
    (character.status === 'ready' && goals.status === 'loading')
  ) {
    return (
      <Screen title="Progress">
        <View accessibilityLabel="Loading goals" style={{ gap: theme.spacing.sm }}>
          <Skeleton width="100%" height={120} />
          <Skeleton width="100%" height={120} />
        </View>
      </Screen>
    );
  }
  if (character.status === 'error' || goals.status === 'error') {
    return (
      <Screen title="Progress">
        <EmptyState
          title="Could not load your goals"
          message="Check your connection and try again."
        />
      </Screen>
    );
  }
  if (character.status !== 'ready' || goals.status !== 'ready' || !uid) return null;

  const views = goals.goals.map((goal) => describeGoal(goal, character.state, now));
  // Unfinished goals first, closest to completion at the top.
  views.sort((a, b) => {
    const aDone = a.progress?.complete ? 1 : 0;
    const bDone = b.progress?.complete ? 1 : 0;
    return aDone - bDone || (b.progress?.fraction ?? 0) - (a.progress?.fraction ?? 0);
  });

  const onRemove = async (goalId: string) => {
    setError(null);
    setRemovingId(goalId);
    try {
      await deleteGoal(uid, character.character.id, goalId);
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Screen title="Progress" action={addGoal}>
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.sm, paddingBottom: theme.spacing.xl }}
      >
        {error ? <Banner tone="danger" message={error} /> : null}
        {views.length === 0 ? (
          <View style={{ gap: theme.spacing.md }}>
            <EmptyState
              title="No goals yet"
              message="Set a target level and RuneDex will track your progress and estimate the time from your own sessions."
            />
            <Button label="Add your first goal" onPress={() => router.push('/goals/new')} />
          </View>
        ) : (
          views.map((view) => (
            <GoalCard
              key={view.goal.id}
              view={view}
              removing={removingId === view.goal.id}
              onRemove={(id) => void onRemove(id)}
              onPlan={(id) => router.push({ pathname: '/goals/[id]', params: { id } })}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
