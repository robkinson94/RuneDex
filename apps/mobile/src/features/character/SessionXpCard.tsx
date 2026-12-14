import { format } from 'date-fns';
import { Text, View } from 'react-native';
import { useTheme } from '@/theme';
import type { SessionXp } from '@/utils/sessionXp';

interface SessionXpCardProps {
  session: SessionXp;
}

const numberFormat = new Intl.NumberFormat('en-GB');
const TOP_GAINS = 3;

/** XP gained since this RuneLite session started; updates as each XP drop syncs. */
export function SessionXpCard({ session }: SessionXpCardProps) {
  const theme = useTheme();
  const { colours } = theme;
  const since = format(new Date(session.startedAt), 'HH:mm');
  const top = session.gains.slice(0, TOP_GAINS);
  const summary = top.map((gain) => `${gain.name} +${numberFormat.format(gain.xp)}`).join(', ');

  return (
    <View
      accessible
      accessibilityLabel={`XP this session since ${since}: ${numberFormat.format(session.totalGained)}.${summary ? ` ${summary}.` : ''}`}
      style={{
        gap: theme.spacing.xxs,
        padding: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: colours.surface,
        borderWidth: 1,
        borderColor: colours.accentMuted,
      }}
    >
      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
        XP this session · since {since}
      </Text>
      <Text style={[theme.typography.title, { color: colours.accent }]}>
        +{numberFormat.format(session.totalGained)}
      </Text>
      {top.length > 0 ? (
        <Text style={[theme.typography.caption, { color: colours.textPrimary }]}>{summary}</Text>
      ) : (
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          No XP gained yet. Gains appear here a few seconds after each XP drop.
        </Text>
      )}
    </View>
  );
}
