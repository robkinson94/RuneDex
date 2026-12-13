import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReferenceItem } from '@runedex/contracts';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { formatGp } from './format';

interface ItemRowProps {
  item: ReferenceItem;
  onPress: (itemId: number) => void;
}

export function ItemRow({ item, onPress }: ItemRowProps) {
  const theme = useTheme();
  const { colours } = theme;
  const membership = item.members ? 'Members' : 'Free-to-play';
  const detail =
    item.highAlch !== null ? `${membership} · High alch ${formatGp(item.highAlch)}` : membership;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}. ${detail}`}
      accessibilityHint="Opens item details"
      onPress={() => onPress(item.id)}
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
          {item.name}
        </Text>
        <Text
          numberOfLines={1}
          style={[theme.typography.caption, { color: colours.textSecondary }]}
        >
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colours.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
});
