import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

type BannerTone = 'info' | 'warning' | 'danger';

interface BannerProps {
  tone: BannerTone;
  message: string;
}

export function Banner({ tone, message }: BannerProps) {
  const theme = useTheme();
  const { colours } = theme;
  const accent =
    tone === 'danger' ? colours.danger : tone === 'warning' ? colours.warning : colours.accent;
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colours.surface,
          borderLeftColor: accent,
          borderRadius: theme.radius.sm,
          padding: theme.spacing.sm,
        },
      ]}
    >
      <Text style={[theme.typography.caption, { color: colours.textPrimary }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderLeftWidth: 3 },
});
