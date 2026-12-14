import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

interface PlanActionRowProps {
  title: string;
  detail: string;
  /** Headline figure on the trailing edge, e.g. "2,651". */
  figure: string;
  figureCaption: string;
  accessibilityLabel: string;
  onPress: () => void;
}

/** One training option in a plan; opens its wiki page for the full details and source. */
export function PlanActionRow({
  title,
  detail,
  figure,
  figureCaption,
  accessibilityLabel,
  onPress,
}: PlanActionRowProps) {
  const theme = useTheme();
  const { colours } = theme;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens the OSRS Wiki page in your browser"
      onPress={onPress}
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
        <Text numberOfLines={2} style={[theme.typography.body, { color: colours.textPrimary }]}>
          {title}
        </Text>
        <Text
          numberOfLines={1}
          style={[theme.typography.caption, { color: colours.textSecondary }]}
        >
          {detail}
        </Text>
      </View>
      <View style={styles.figure}>
        <Text style={[theme.typography.number, { color: colours.accent }]}>{figure}</Text>
        <Text style={[theme.typography.micro, { color: colours.textSecondary }]}>
          {figureCaption}
        </Text>
      </View>
      <Ionicons name="open-outline" size={16} color={colours.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  figure: { alignItems: 'flex-end' },
});
