import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityHint,
}: ButtonProps) {
  const theme = useTheme();
  const { colours, radius } = theme;
  const isInactive = disabled || loading;
  const foreground = variant === 'primary' ? colours.onAccent : colours.accent;

  const content = loading ? (
    <ActivityIndicator color={foreground} />
  ) : (
    <Text style={[theme.typography.label, { color: foreground }]}>{label}</Text>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      disabled={isInactive}
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: isInactive ? 0.55 : 1,
        transform: [{ scale: pressed && !isInactive ? 0.98 : 1 }],
      })}
    >
      {variant === 'primary' ? (
        // Gold bar: light-to-dark gradient with a thin highlight, like a polished bevel.
        <LinearGradient
          colors={[colours.goldLight, colours.accent, colours.goldDark]}
          locations={[0, 0.45, 1]}
          style={[
            styles.base,
            {
              minHeight: theme.minTouchTarget,
              borderRadius: radius.md,
              paddingHorizontal: theme.spacing.md,
              borderColor: colours.goldDark,
            },
          ]}
        >
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.base,
            {
              minHeight: theme.minTouchTarget,
              borderRadius: radius.md,
              paddingHorizontal: theme.spacing.md,
              backgroundColor: variant === 'secondary' ? colours.surfaceRaised : 'transparent',
              borderColor: variant === 'secondary' ? colours.accentMuted : 'transparent',
            },
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
