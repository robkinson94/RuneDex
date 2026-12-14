import { SKILLS, type Goal } from '@runedex/contracts';
import { isDamageTrainedSkill, planSkillGoal, type MembershipFilter } from '@runedex/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { useGoals } from '@/hooks/useGoals';
import { useNow } from '@/hooks/useNow';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { useSkillActions } from '@/hooks/useSkillActions';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import { describeGoal, estimateText } from '@/utils/goalView';
import { CombatPlanView } from './CombatPlanView';
import { SkillPlanView } from './SkillPlanView';

const SHORT_LIST = 8;

interface GoalPlanProps {
  goal: Goal;
}

function GoalPlan({ goal }: GoalPlanProps) {
  const theme = useTheme();
  const now = useNow(15_000);
  const character = useSelectedCharacter();
  const actions = useSkillActions(goal.skill);
  const [membership, setMembership] = useState<MembershipFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const state = character.status === 'ready' ? character.state : null;
  const view = describeGoal(goal, state, now);

  if (actions.status === 'loading' || character.status === 'loading') {
    return (
      <View accessibilityLabel="Loading plan" style={{ gap: theme.spacing.sm }}>
        <Skeleton width="100%" height={110} />
        <Skeleton width="100%" height={56} />
        <Skeleton width="100%" height={56} />
        <Skeleton width="100%" height={56} />
      </View>
    );
  }
  if (actions.status === 'error') {
    return (
      <EmptyState
        title="Could not load training options"
        message="Check your connection and try again."
      />
    );
  }
  const xp = state?.skills[goal.skill]?.xp;
  if (xp == null) {
    return (
      <EmptyState
        title="Your current XP is unknown"
        message={`${view.skillName} is unranked on the Hiscores, so there is nothing to plan from yet. Pair RuneLite or gain enough XP to appear on the Hiscores.`}
      />
    );
  }

  if (actions.status === 'unsupported') {
    if (isDamageTrainedSkill(goal.skill) && view.progress) {
      return (
        <ScrollView
          contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
        >
          <CombatPlanView
            skill={goal.skill}
            skillName={view.skillName}
            currentLevel={view.currentLevel ?? 1}
            targetLevel={goal.targetLevel}
            xpRemaining={view.progress.xpRemaining}
            estimate={estimateText(view)}
          />
        </ScrollView>
      );
    }
    return (
      <EmptyState
        title={`No training catalogue for ${view.skillName}`}
        message="The OSRS Wiki has no skill calculator data for this skill, so RuneDex cannot list options for it yet. Progress is still tracked on the Progress tab."
      />
    );
  }

  const plan = planSkillGoal(xp, goal.targetLevel, actions.actions, {
    membership,
    limit: showAll ? Number.POSITIVE_INFINITY : SHORT_LIST,
  });

  return (
    <ScrollView contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}>
      {actions.fromCache || (character.status === 'ready' && character.fromCache) ? (
        <Banner
          tone="warning"
          message="You are offline. Showing the last saved data, which may be out of date."
        />
      ) : null}
      <SkillPlanView
        skillName={view.skillName}
        plan={plan}
        estimate={estimateText(view)}
        membership={membership}
        onMembershipChange={setMembership}
        showAll={showAll}
        onShowAll={() => setShowAll(true)}
        freshnessLabel={describeFreshness(actions.fetchedAt, now, Number.POSITIVE_INFINITY).label}
      />
    </ScrollView>
  );
}

export function GoalPlanScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const character = useSelectedCharacter();
  const characterId = character.status === 'ready' ? character.character.id : null;
  const goals = useGoals(characterId);
  const goal = goals.status === 'ready' ? goals.goals.find((entry) => entry.id === id) : undefined;
  const back = <Button variant="ghost" label="Back" onPress={() => router.back()} />;
  const skillName = SKILLS.find((skill) => skill.key === goal?.skill)?.name;
  const title = goal && skillName ? `${skillName} ${goal.targetLevel}` : 'Plan';
  const loading =
    character.status === 'loading' || (character.status === 'ready' && goals.status === 'loading');

  return (
    <Screen title={title} action={back}>
      {goal ? <GoalPlan goal={goal} /> : null}
      {!goal && loading ? (
        <View accessibilityLabel="Loading plan" style={{ gap: theme.spacing.sm }}>
          <Skeleton width="100%" height={110} />
        </View>
      ) : null}
      {!goal && !loading ? (
        <EmptyState
          title="Goal not found"
          message="It may have been removed. Go back to see your goals."
        />
      ) : null}
    </Screen>
  );
}
