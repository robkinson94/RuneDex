import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function CompanionScreen() {
  return (
    <Screen title="Companion">
      <EmptyState
        title="Companion not available yet"
        message="Ask questions about your account once your character is set up."
      />
    </Screen>
  );
}
