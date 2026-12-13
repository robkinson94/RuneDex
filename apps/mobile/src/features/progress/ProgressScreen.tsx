import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function ProgressScreen() {
  return (
    <Screen title="Progress">
      <EmptyState
        title="No goals yet"
        message="Set a goal to track milestones and see how far you have to go."
      />
    </Screen>
  );
}
