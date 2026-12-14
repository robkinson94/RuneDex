import { Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme';
import { formatHours, type GoalView } from '@/utils/goalView';

interface GoalCardProps {
  view: GoalView;
  onRemove?: (goalId: string) => void;
  removing?: boolean;
}

const numberFormat = new Intl.NumberFormat('en-GB');
const compactFormat = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function estimateText(view: GoalView): string | null {
  const { estimate, skillName } = view;
  if (!estimate) return null;
  switch (estimate.kind) {
    case 'complete':
      return 'Goal reached.';
    case 'measured':
      return `About ${formatHours(estimate.hours)} of ${skillName} at your rate this session (${compactFormat.format(estimate.xpPerHour)} XP/h). An estimate, not a promise.`;
    case 'needsSession':
      return `Train ${skillName} for a few minutes this session to estimate the time from your own rate.`;
    case 'needsSync':
      return 'Pair RuneLite to estimate time from your own sessions.';
  }
}

export function GoalCard({ view, onRemove, removing = false }: GoalCardProps) {
  const theme = useTheme();
  const { colours } = theme;
  const { goal, skillName, currentLevel, progress } = view;
  const complete = progress?.complete ?? false;
  const title = `${skillName} ${goal.targetLevel}`;
  const levelLine =
    currentLevel !== null
      ? `Level ${currentLevel} → ${goal.targetLevel}`
      : `Target level ${goal.targetLevel}`;
  const remainingLine = progress
    ? complete
      ? 'Complete'
      : `${numberFormat.format(progress.xpRemaining)} XP to go`
    : 'Progress unknown: this skill is unranked on the Hiscores.';
  const estimate = estimateText(view);

  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${levelLine}. ${remainingLine}.${estimate ? ` ${estimate}` : ''}`}
      style={{
        gap: theme.spacing.xs,
        padding: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: colours.surface,
        borderWidth: 1,
        borderColor: complete ? colours.success : colours.border,
      }}
    >
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}
      >
        <Text style={[theme.typography.subtitle, { color: colours.textPrimary }]}>{title}</Text>
        {progress ? (
          <Text
            style={[
              theme.typography.caption,
              { color: complete ? colours.success : colours.accent },
            ]}
          >
            {Math.floor(progress.fraction * 100)}%
          </Text>
        ) : null}
      </View>
      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>{levelLine}</Text>
      {progress ? (
        <View
          style={{
            height: 6,
            borderRadius: 3,
            overflow: 'hidden',
            backgroundColor: colours.surfaceRaised,
          }}
        >
          <View
            style={{
              height: 6,
              width: `${Math.round(progress.fraction * 100)}%`,
              backgroundColor: complete ? colours.success : colours.accent,
            }}
          />
        </View>
      ) : null}
      <Text style={[theme.typography.body, { color: colours.textPrimary }]}>{remainingLine}</Text>
      {estimate && !complete ? (
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>{estimate}</Text>
      ) : null}
      {onRemove ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Button
            variant="ghost"
            label={complete ? 'Clear goal' : 'Remove'}
            accessibilityHint={`Removes the ${title} goal`}
            loading={removing}
            onPress={() => onRemove(goal.id)}
          />
        </View>
      ) : null}
    </View>
  );
}
