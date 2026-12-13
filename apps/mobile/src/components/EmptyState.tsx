import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

interface EmptyStateProps {
  title: string;
  message: string;
}

export function EmptyState({ title, message }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${message}`}
      style={[
        styles.container,
        {
          backgroundColor: theme.colours.surface,
          borderColor: theme.colours.border,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.lg,
          gap: theme.spacing.xs,
        },
      ]}
    >
      <Text style={[theme.typography.subtitle, { color: theme.colours.accent }]}>{title}</Text>
      <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: StyleSheet.hairlineWidth },
});
