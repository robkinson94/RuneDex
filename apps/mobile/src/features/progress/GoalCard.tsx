import { Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { useTheme } from '@/theme';
import { canPlanSkill, estimateText, type GoalView } from '@/utils/goalView';

interface GoalCardProps {
  view: GoalView;
  onRemove?: (goalId: string) => void;
  removing?: boolean;
  /** Opens the training plan for this goal. */
  onPlan?: (goalId: string) => void;
}

const numberFormat = new Intl.NumberFormat('en-GB');

export function GoalCard({ view, onRemove, removing = false, onPlan }: GoalCardProps) {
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
  const showPlan = onPlan !== undefined && !complete && canPlanSkill(goal.skill);

  return (
    <Frame
      variant="gold"
      accessible
      accessibilityLabel={`${title}. ${levelLine}. ${remainingLine}.${estimate ? ` ${estimate}` : ''}`}
      innerStyle={{ gap: theme.spacing.xs }}
    >
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}
      >
        <Text style={[theme.typography.subtitle, { color: colours.textPrimary }]}>{title}</Text>
        {progress ? (
          <Text
            style={[
              theme.typography.number,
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
      {onRemove || showPlan ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.xs }}>
          {showPlan ? (
            <Button
              variant="secondary"
              label="Plan training"
              accessibilityHint={`Shows ways to train towards ${title}`}
              onPress={() => onPlan?.(goal.id)}
            />
          ) : null}
          {onRemove ? (
            <Button
              variant="ghost"
              label={complete ? 'Clear goal' : 'Remove'}
              accessibilityHint={`Removes the ${title} goal`}
              loading={removing}
              onPress={() => onRemove(goal.id)}
            />
          ) : null}
        </View>
      ) : null}
    </Frame>
  );
}
