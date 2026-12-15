import { wikiPageUrl, type ReferenceQuest } from '@runedex/contracts';
import { planQuest } from '@runedex/domain';
import { formatDistanceToNowStrict } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Frame } from '@/components/Frame';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { DexAttribution } from '@/features/dex/DexAttribution';
import { useNow } from '@/hooks/useNow';
import { useQuestPlanner, type QuestCharacterProgress } from '@/hooks/useQuestPlanner';
import { markQuestsDone, unmarkQuests } from '@/services/questProgressService';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import {
  STATUS_LABELS,
  describeRequirement,
  displayStatus,
  questName,
  statusSentence,
} from '@/utils/questView';
import { QuestPathView } from './QuestPathView';
import { RequirementRow } from './RequirementRow';

const numberFormat = new Intl.NumberFormat('en-GB');

interface SectionHeaderProps {
  title: string;
}

function SectionHeader({ title }: SectionHeaderProps) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[theme.typography.subtitle, { color: theme.colours.textPrimary }]}
    >
      {title}
    </Text>
  );
}

interface QuestProgressPanelProps {
  quest: ReferenceQuest;
  quests: readonly ReferenceQuest[];
  characterProgress: QuestCharacterProgress;
  onOpenQuest: (title: string) => void;
}

/** Status for the selected character, with marking and the path to the quest. */
function QuestProgressPanel({
  quest,
  quests,
  characterProgress,
  onOpenQuest,
}: QuestProgressPanelProps) {
  const theme = useTheme();
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const evaluation = characterProgress.evaluations.get(quest.title);
  const path = useMemo(
    () => planQuest(quest.title, quests, characterProgress.progress),
    [quest.title, quests, characterProgress.progress],
  );
  if (!evaluation || !path) return null;

  const done = evaluation.status === 'done';
  const sync = characterProgress.sync;
  const syncedState = sync?.states.get(quest.title) ?? null;
  const status = displayStatus(evaluation.status, syncedState === 'inProgress');
  const sentence =
    status === 'inProgress' ? 'Started in the game, not finished yet.' : statusSentence(evaluation);
  // Synced quests cannot be marked: the game's state wins (ADR-009).
  const earlier = path.questsToDo
    .map((entry) => entry.title)
    .filter((title) => !sync?.states.has(title));
  const characterId = characterProgress.character.id;

  const save = (action: () => Promise<void>) => {
    setSaving(true);
    setSaveError(false);
    action()
      .catch(() => setSaveError(true))
      .finally(() => setSaving(false));
  };
  const mark = (titles: string[]) => {
    if (uid) save(() => markQuestsDone(uid, characterId, titles));
  };
  const unmark = () => {
    if (!uid) return;
    // A finished parent implies its parts and a part's parent was finished, so clear both.
    const parts = quests
      .filter((entry) => entry.partOf === quest.title)
      .map((entry) => entry.title);
    const related = [quest.title, ...parts, ...(quest.partOf ? [quest.partOf] : [])];
    save(() => unmarkQuests(uid, characterId, related));
  };

  return (
    <>
      <Frame variant="gold" accessible={false} innerStyle={{ gap: theme.spacing.sm }}>
        <View accessible accessibilityLabel={`${STATUS_LABELS[status]}. ${sentence}`}>
          <Text style={[theme.typography.subtitle, { color: theme.colours.accent }]}>
            {STATUS_LABELS[status]}
          </Text>
          <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
            {sentence}
          </Text>
        </View>
        {sync && syncedState ? (
          <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
            Synced from RuneLite{' '}
            {formatDistanceToNowStrict(new Date(sync.observedAt), { addSuffix: true })}.
          </Text>
        ) : done ? (
          <Button variant="secondary" label="Unmark as done" loading={saving} onPress={unmark} />
        ) : earlier.length > 0 ? (
          <>
            <Button
              label={`Mark as done, with ${earlier.length} earlier quest${earlier.length === 1 ? '' : 's'}`}
              accessibilityHint="Finishing this quest means its prerequisite quests were finished too"
              loading={saving}
              onPress={() => mark([quest.title, ...earlier])}
            />
            <Button
              variant="ghost"
              label="Mark only this quest"
              disabled={saving}
              onPress={() => mark([quest.title])}
            />
          </>
        ) : (
          <Button label="Mark as done" loading={saving} onPress={() => mark([quest.title])} />
        )}
        {saveError ? (
          <Text
            accessibilityRole="alert"
            style={[theme.typography.caption, { color: theme.colours.danger }]}
          >
            Could not save. Check your connection and try again.
          </Text>
        ) : null}
      </Frame>

      {!done ? (
        <QuestPathView
          path={path}
          onOpenQuest={onOpenQuest}
          isStarted={(title) => sync?.states.get(title) === 'inProgress'}
        />
      ) : null}
    </>
  );
}

export function QuestDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(60_000);
  const params = useLocalSearchParams<{ number: string }>();
  const planner = useQuestPlanner();
  const back = <Button variant="ghost" label="Back" onPress={() => router.back()} />;

  const ready = planner.status === 'ready' ? planner : null;
  const quest = ready?.quests.find((entry) => entry.number === params.number) ?? null;
  const byTitle = useMemo(
    () => new Map((ready?.quests ?? []).map((entry) => [entry.title, entry])),
    [ready?.quests],
  );
  const leadsTo = useMemo(
    () =>
      quest && ready
        ? ready.quests.filter((entry) =>
            entry.requirements?.some(
              (requirement) => requirement.kind === 'quest' && requirement.title === quest.title,
            ),
          )
        : [],
    [quest, ready],
  );

  if (planner.status === 'loading') {
    return (
      <Screen title="Quest" action={back}>
        <View accessibilityLabel="Loading quest" style={{ gap: theme.spacing.sm }}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="100%" height={120} />
          <Skeleton width="100%" height={56} />
        </View>
      </Screen>
    );
  }
  if (planner.status === 'error' || planner.status === 'unavailable') {
    return (
      <Screen title="Quest" action={back}>
        <EmptyState title="Could not load quests" message="Check your connection and try again." />
      </Screen>
    );
  }
  if (!ready || !quest) {
    return (
      <Screen title="Quest" action={back}>
        <EmptyState
          title="Quest not found"
          message="It may have been removed from the reference data."
        />
      </Screen>
    );
  }

  const { name, partOf } = questName(quest);
  const characterProgress = ready.characterProgress;
  const evaluation = characterProgress?.evaluations.get(quest.title) ?? null;
  const freshness = describeFreshness(ready.fetchedAt, now, Infinity);
  const facts = [
    quest.members ? 'Members' : 'Free-to-play',
    quest.difficulty,
    quest.length,
    `${numberFormat.format(quest.questPoints)} quest point${quest.questPoints === 1 ? '' : 's'}`,
    quest.series ? `Series: ${quest.series}` : null,
  ].filter((fact): fact is string => fact !== null);
  const openQuest = (title: string) => {
    const target = byTitle.get(title);
    if (target) router.push({ pathname: '/dex/quest/[number]', params: { number: target.number } });
  };

  return (
    <Screen title="Quest" action={back}>
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      >
        <View style={{ gap: theme.spacing.xxs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.title, { color: theme.colours.textPrimary }]}
          >
            {name}
          </Text>
          {partOf ? (
            <Text style={[theme.typography.caption, { color: theme.colours.accent }]}>
              Part of {partOf}
            </Text>
          ) : null}
          <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
            {facts.join(' · ')}
          </Text>
        </View>

        {ready.fromCache ? (
          <Banner tone="warning" message="You are offline. Showing saved quest data." />
        ) : null}
        {characterProgress ? (
          <QuestProgressPanel
            quest={quest}
            quests={ready.quests}
            characterProgress={characterProgress}
            onOpenQuest={openQuest}
          />
        ) : (
          <Banner
            tone="info"
            message={
              ready.progressError
                ? 'Could not load your quest progress, so requirements are not checked.'
                : 'Add a character to check these requirements against your levels.'
            }
          />
        )}

        <View>
          <SectionHeader title="Requirements" />
          {quest.requirements === null ? (
            <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
              The wiki has no requirements data for this quest yet. Check the wiki page.
            </Text>
          ) : quest.requirements.length === 0 ? (
            <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
              No requirements.
            </Text>
          ) : (
            quest.requirements.map((requirement, index) => {
              const evaluated = evaluation?.requirements[index] ?? {
                requirement,
                status: requirement.kind === 'other' ? 'unchecked' : 'unknown',
                current: null,
              };
              const text = describeRequirement(
                evaluated,
                (title) => characterProgress?.sync?.states.has(title) ?? false,
              );
              return (
                <RequirementRow
                  key={`${requirement.kind}-${index}`}
                  status={evaluated.status}
                  title={text.title}
                  detail={characterProgress || requirement.kind === 'other' ? text.detail : null}
                  {...(requirement.kind === 'quest' && {
                    onPress: () => openQuest(requirement.title),
                  })}
                />
              );
            })
          )}
          {evaluation && evaluation.uncheckedCount > 0 ? (
            <Text
              style={[
                theme.typography.caption,
                { color: theme.colours.textSecondary, paddingTop: theme.spacing.xs },
              ]}
            >
              RuneDex does not check text requirements such as combat ability or items. They are
              shown as the wiki words them.
            </Text>
          ) : null}
        </View>

        {leadsTo.length > 0 ? (
          <View>
            <SectionHeader title="Leads to" />
            {leadsTo.map((entry) => (
              <RequirementRow
                key={entry.number}
                status={
                  characterProgress?.evaluations.get(entry.title)?.status === 'done'
                    ? 'met'
                    : 'unchecked'
                }
                title={questName(entry).name}
                detail={
                  characterProgress
                    ? STATUS_LABELS[
                        characterProgress.evaluations.get(entry.title)?.status ?? 'unknown'
                      ]
                    : null
                }
                onPress={() => openQuest(entry.title)}
              />
            ))}
          </View>
        ) : null}

        <Button
          variant="secondary"
          label="View on the OSRS Wiki"
          accessibilityHint="Opens the quest page in your browser"
          onPress={() => void Linking.openURL(wikiPageUrl(quest.title))}
        />
        <DexAttribution subject="Quest data" freshnessLabel={freshness.label} />
      </ScrollView>
    </Screen>
  );
}
