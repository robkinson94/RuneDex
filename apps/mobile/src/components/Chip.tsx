import { Pressable, Text } from 'react-native';
import { useTheme } from '@/theme';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const theme = useTheme();
  const { colours } = theme;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: theme.minTouchTarget,
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.sm,
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: selected ? colours.accent : colours.border,
        backgroundColor: selected ? colours.surfaceRaised : colours.surface,
      }}
    >
      <Text
        style={[
          theme.typography.caption,
          { color: selected ? colours.accent : colours.textSecondary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
