import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function DexScreen() {
  return (
    <Screen title="Dex">
      <EmptyState
        title="Nothing to browse yet"
        message="Search for items, monsters and quests once reference data is available."
      />
    </Screen>
  );
}
