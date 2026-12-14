import { View } from 'react-native';
import { useTheme } from '@/theme';

/** Ornamental rule: line, gold diamond, line. Decorative, so hidden from screen readers. */
export function Divider() {
  const { colours, spacing } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: colours.accentMuted }} />
      <View
        style={{
          width: 7,
          height: 7,
          backgroundColor: colours.accent,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View style={{ flex: 1, height: 1, backgroundColor: colours.accentMuted }} />
    </View>
  );
}
