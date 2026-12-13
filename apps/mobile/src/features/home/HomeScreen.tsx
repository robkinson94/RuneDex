import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function HomeScreen() {
  return (
    <Screen title="Home">
      <EmptyState
        title="Welcome to RuneDex"
        message="Add a character to see your connection status, recent sessions and next goal here."
      />
    </Screen>
  );
}
