import { format } from 'date-fns';
import { Text } from 'react-native';
import { Frame } from '@/components/Frame';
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
    <Frame
      variant="parchment"
      accessible
      accessibilityLabel={`XP this session since ${since}: ${numberFormat.format(session.totalGained)}.${summary ? ` ${summary}.` : ''}`}
      innerStyle={{ gap: theme.spacing.xxs }}
    >
      <Text style={[theme.typography.caption, { color: colours.onParchmentMuted }]}>
        XP this session · since {since}
      </Text>
      <Text style={[theme.typography.display, { color: colours.onParchment }]}>
        +{numberFormat.format(session.totalGained)}
      </Text>
      {top.length > 0 ? (
        <Text style={[theme.typography.bodyStrong, { color: colours.onParchment }]}>{summary}</Text>
      ) : (
        <Text style={[theme.typography.caption, { color: colours.onParchmentMuted }]}>
          No XP gained yet. Gains appear here a few seconds after each XP drop.
        </Text>
      )}
    </Frame>
  );
}
