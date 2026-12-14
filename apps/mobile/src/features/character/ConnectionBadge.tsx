import { Text, View } from 'react-native';
import { useTheme } from '@/theme';
import type { SyncConnection } from '@/utils/connection';

interface ConnectionBadgeProps {
  connection: SyncConnection;
  freshnessLabel: string;
}

const LABELS: Record<SyncConnection, string> = {
  online: 'Connected to RuneLite',
  stale: 'RuneLite not responding',
  offline: 'Logged out',
};

export function ConnectionBadge({ connection, freshnessLabel }: ConnectionBadgeProps) {
  const theme = useTheme();
  const { colours } = theme;
  const dot =
    connection === 'online'
      ? colours.success
      : connection === 'stale'
        ? colours.warning
        : colours.textSecondary;
  return (
    <View
      accessible
      accessibilityLabel={`${LABELS[connection]}. ${freshnessLabel}`}
      style={{ gap: theme.spacing.xxs }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
        <Text style={[theme.typography.caption, { color: colours.textPrimary }]}>
          {LABELS[connection]}
        </Text>
      </View>
      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
        {freshnessLabel}
      </Text>
    </View>
  );
}
