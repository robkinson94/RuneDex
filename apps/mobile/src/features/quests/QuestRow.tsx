import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReferenceQuest } from '@runedex/contracts';
import type { QuestStatus } from '@runedex/domain';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { STATUS_LABELS, questDetail, questName } from '@/utils/questView';
import { QuestStatusBadge } from './QuestStatusBadge';

interface QuestRowProps {
  quest: ReferenceQuest;
  /** Null when no character is selected. */
  status: QuestStatus | null;
  onPress: (quest: ReferenceQuest) => void;
}

export function QuestRow({ quest, status, onPress }: QuestRowProps) {
  const theme = useTheme();
  const { colours } = theme;
  const { name, partOf } = questName(quest);
  const detail = partOf ? `Part of ${partOf} · ${questDetail(quest)}` : questDetail(quest);
  const statusText = status ? ` ${STATUS_LABELS[status]}.` : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${detail}.${statusText}`}
      accessibilityHint="Opens quest requirements"
      onPress={() => onPress(quest)}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: theme.minTouchTarget + theme.spacing.sm,
          paddingVertical: theme.spacing.xs,
          paddingHorizontal: theme.spacing.sm,
          borderRadius: theme.radius.md,
          backgroundColor: pressed ? colours.surfaceRaised : colours.surface,
          gap: theme.spacing.sm,
        },
      ]}
    >
      <View style={styles.text}>
        <Text numberOfLines={1} style={[theme.typography.body, { color: colours.textPrimary }]}>
          {name}
        </Text>
        <Text
          numberOfLines={1}
          style={[theme.typography.caption, { color: colours.textSecondary }]}
        >
          {detail}
        </Text>
      </View>
      {status ? <QuestStatusBadge status={status} /> : null}
      <Ionicons name="chevron-forward" size={18} color={colours.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
});
