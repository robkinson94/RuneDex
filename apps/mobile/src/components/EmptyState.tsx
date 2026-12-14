import { Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { Frame } from './Frame';

interface EmptyStateProps {
  title: string;
  message: string;
}

export function EmptyState({ title, message }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <Frame
      variant="bronze"
      padding={theme.spacing.lg}
      accessible
      accessibilityLabel={`${title}. ${message}`}
    >
      <View style={{ gap: theme.spacing.xs }}>
        <Text style={[theme.typography.subtitle, { color: theme.colours.accent }]}>{title}</Text>
        <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
          {message}
        </Text>
      </View>
    </Frame>
  );
}
