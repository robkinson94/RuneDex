import { Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { STATUS_LABELS, type QuestDisplayStatus } from '@/utils/questView';

interface QuestStatusBadgeProps {
  status: QuestDisplayStatus;
}

/** Compact status pill; the colour repeats the word, it never replaces it. */
export function QuestStatusBadge({ status }: QuestStatusBadgeProps) {
  const theme = useTheme();
  const { colours } = theme;
  const colour = {
    done: colours.success,
    ready: colours.accent,
    blocked: colours.textSecondary,
    unknown: colours.warning,
    inProgress: colours.textPrimary,
  }[status];
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colour,
        borderRadius: theme.radius.pill,
        paddingHorizontal: theme.spacing.xs,
        paddingVertical: theme.spacing.xxs,
      }}
    >
      <Text style={[theme.typography.caption, { color: colour }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}
