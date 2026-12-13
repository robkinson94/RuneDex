import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function CharacterScreen() {
  return (
    <Screen title="Character">
      <EmptyState
        title="No character yet"
        message="Look up your character by RuneScape name to see your skills from the public Hiscores."
      />
    </Screen>
  );
}
