import { REFERENCE_LICENCE, wikiPageUrl } from '@runedex/contracts';
import type { MembershipFilter, PlannerAction, SkillPlan } from '@runedex/domain';
import { Linking, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Frame } from '@/components/Frame';
import { useTheme } from '@/theme';
import { PlanActionRow } from './PlanActionRow';

interface SkillPlanViewProps {
  skillName: string;
  plan: SkillPlan;
  /** From the player's own session rate; null when there is nothing to say. */
  estimate: string | null;
  membership: MembershipFilter;
  onMembershipChange: (membership: MembershipFilter) => void;
  showAll: boolean;
  onShowAll: () => void;
  freshnessLabel: string;
}

const numberFormat = new Intl.NumberFormat('en-GB');
const xpFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function actionTitle(action: PlannerAction): string {
  return action.label ?? action.name;
}

function membershipText(action: PlannerAction): string {
  if (action.members === true) return ' · Members';
  if (action.members === false) return ' · Free-to-play';
  return '';
}

function openWiki(action: PlannerAction): void {
  void Linking.openURL(wikiPageUrl(action.name));
}

export function SkillPlanView({
  skillName,
  plan,
  estimate,
  membership,
  onMembershipChange,
  showAll,
  onShowAll,
  freshnessLabel,
}: SkillPlanViewProps) {
  const theme = useTheme();
  const { colours } = theme;
  const hiddenCount = plan.availableCount - plan.available.length;

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Frame
        variant="gold"
        accessible
        accessibilityLabel={
          plan.complete
            ? `${skillName} level ${plan.targetLevel} reached.`
            : `Level ${plan.currentLevel} to ${plan.targetLevel}. ${numberFormat.format(plan.xpRemaining)} XP to go.${estimate ? ` ${estimate}` : ''}`
        }
        innerStyle={{ gap: theme.spacing.xxs }}
      >
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          Level {plan.currentLevel} → {plan.targetLevel}
        </Text>
        <Text style={[theme.typography.display, { color: colours.accent }]}>
          {plan.complete ? 'Goal reached' : `${numberFormat.format(plan.xpRemaining)} XP`}
        </Text>
        {estimate && !plan.complete ? (
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            {estimate}
          </Text>
        ) : null}
      </Frame>

      {plan.complete ? null : (
        <>
          <View
            accessibilityRole="radiogroup"
            style={{ flexDirection: 'row', gap: theme.spacing.xs }}
          >
            <Chip
              label="All options"
              selected={membership === 'all'}
              onPress={() => onMembershipChange('all')}
            />
            <Chip
              label="Free-to-play only"
              selected={membership === 'freeToPlay'}
              onPress={() => onMembershipChange('freeToPlay')}
            />
          </View>

          <View style={{ gap: theme.spacing.xs }}>
            <Text
              accessibilityRole="header"
              style={[theme.typography.subtitle, { color: colours.textPrimary }]}
            >
              Unlocked now
            </Text>
            <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
              Highest level first. Each count assumes you train only that until the goal, so unlocks
              on the way will shorten it.
            </Text>
            {plan.available.length === 0 ? (
              <Text style={[theme.typography.body, { color: colours.textSecondary }]}>
                Nothing in the catalogue matches yet.
              </Text>
            ) : (
              plan.available.map(({ action, actionsToGoal }) => (
                <PlanActionRow
                  key={`${action.name}|${action.label ?? ''}|${action.level}`}
                  title={actionTitle(action)}
                  detail={`Level ${action.level} · ${xpFormat.format(action.xp)} XP each${membershipText(action)}`}
                  figure={numberFormat.format(actionsToGoal)}
                  figureCaption="to goal"
                  accessibilityLabel={`${actionTitle(action)}, level ${action.level}, ${xpFormat.format(action.xp)} XP each. About ${numberFormat.format(actionsToGoal)} to reach the goal.`}
                  onPress={() => openWiki(action)}
                />
              ))
            )}
            {hiddenCount > 0 && !showAll ? (
              <Button
                variant="ghost"
                label={`Show all ${plan.availableCount}`}
                onPress={onShowAll}
              />
            ) : null}
          </View>

          {plan.upcoming.length > 0 ? (
            <View style={{ gap: theme.spacing.xs }}>
              <Text
                accessibilityRole="header"
                style={[theme.typography.subtitle, { color: colours.textPrimary }]}
              >
                Unlocks on the way
              </Text>
              {plan.upcoming.map(({ action, xpToUnlock }) => (
                <PlanActionRow
                  key={`${action.name}|${action.label ?? ''}|${action.level}`}
                  title={actionTitle(action)}
                  detail={`Level ${action.level} · ${xpFormat.format(action.xp)} XP each${membershipText(action)}`}
                  figure={compactFormat.format(xpToUnlock)}
                  figureCaption="XP away"
                  accessibilityLabel={`${actionTitle(action)} unlocks at level ${action.level}, ${numberFormat.format(xpToUnlock)} XP away. ${xpFormat.format(action.xp)} XP each.`}
                  onPress={() => openWiki(action)}
                />
              ))}
              {plan.upcomingCount > plan.upcoming.length ? (
                <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
                  And {plan.upcomingCount - plan.upcoming.length} more before level{' '}
                  {plan.targetLevel}.
                </Text>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
        Training data from the Old School RuneScape Wiki skill calculators, licensed{' '}
        {REFERENCE_LICENCE}. {freshnessLabel}. XP per action is before outfits, boosts and bonuses;
        requirements beyond level (quests, items) are on each wiki page.
      </Text>
    </View>
  );
}
