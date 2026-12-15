import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { QuestBrowser } from '@/features/quests/QuestBrowser';
import { useItemReference } from '@/hooks/useItemReference';
import { useTheme } from '@/theme';
import { ItemBrowser } from './ItemBrowser';

type DexSection = 'items' | 'quests';

const SECTIONS: readonly { value: DexSection; label: string }[] = [
  { value: 'items', label: 'Items' },
  { value: 'quests', label: 'Quests' },
];

export function DexScreen() {
  // Kept here so item data stays loaded while the quest section is showing.
  useItemReference();
  const theme = useTheme();
  const [section, setSection] = useState<DexSection>('items');

  return (
    <Screen title="Dex">
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Dex section"
          style={{ flexDirection: 'row', gap: theme.spacing.xs, paddingBottom: theme.spacing.sm }}
        >
          {SECTIONS.map(({ value, label }) => (
            <Chip
              key={value}
              label={label}
              selected={section === value}
              onPress={() => setSection(value)}
            />
          ))}
        </View>
        {section === 'items' ? <ItemBrowser /> : <QuestBrowser />}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
