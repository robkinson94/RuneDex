import type { ReferenceQuest } from '@runedex/contracts';
import { FlashList } from '@shopify/flash-list';
import { formatDistanceToNowStrict } from 'date-fns';
import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Skeleton } from '@/components/Skeleton';
import { TextField } from '@/components/TextField';
import { DexAttribution } from '@/features/dex/DexAttribution';
import { useNow } from '@/hooks/useNow';
import { useQuestPlanner } from '@/hooks/useQuestPlanner';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import {
  QUEST_FILTERS,
  displayStatus,
  searchQuests,
  type QuestDisplayStatus,
  type QuestFilter,
} from '@/utils/questView';
import { QuestRow } from './QuestRow';

/** Reference data changes slowly; label it stale only after two days. */
const REFERENCE_STALE_AFTER_MS = 2 * 24 * 60 * 60 * 1000;
const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];
const numberFormat = new Intl.NumberFormat('en-GB');

/** The quest half of the Dex: every released quest, checked against the selected character. */
export function QuestBrowser() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(60_000);
  const planner = useQuestPlanner();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuestFilter>('all');
  const deferredQuery = useDeferredValue(query);

  const ready = planner.status === 'ready' ? planner : null;
  const characterProgress = ready?.characterProgress ?? null;
  // Status filters need a character; without one, every quest is listed.
  const activeFilter = characterProgress ? filter : 'all';
  const results = useMemo(
    () =>
      ready
        ? searchQuests(
            ready.quests,
            deferredQuery,
            activeFilter,
            characterProgress?.evaluations ?? null,
          )
        : [],
    [ready, deferredQuery, activeFilter, characterProgress],
  );
  const summary = useMemo(() => {
    if (!ready || !characterProgress) return null;
    const whole = ready.quests.filter((quest) => quest.partOf === null);
    const done = whole.filter((quest) => characterProgress.progress.completed.has(quest.title));
    const source = characterProgress.sync
      ? `Synced from RuneLite ${formatDistanceToNowStrict(new Date(characterProgress.sync.observedAt), { addSuffix: true })}.`
      : 'From quests you marked as done.';
    return (
      `${numberFormat.format(done.length)} of ${numberFormat.format(whole.length)} quests done · ` +
      `${numberFormat.format(characterProgress.questPoints)} of ` +
      `${numberFormat.format(ready.totalQuestPoints)} quest points. ${source}`
    );
  }, [ready, characterProgress]);

  const freshness = ready
    ? describeFreshness(ready.fetchedAt, now, REFERENCE_STALE_AFTER_MS)
    : null;
  const hasQuery = deferredQuery.trim().length > 0;
  const rowStatus = (title: string): QuestDisplayStatus | null => {
    const status = characterProgress?.evaluations.get(title)?.status;
    if (!status) return null;
    return displayStatus(status, characterProgress?.sync?.states.get(title) === 'inProgress');
  };
  const openQuest = (quest: ReferenceQuest) =>
    router.push({ pathname: '/dex/quest/[number]', params: { number: quest.number } });

  return (
    <>
      <View style={{ gap: theme.spacing.sm, paddingBottom: theme.spacing.sm }}>
        <TextField
          label="Search quests"
          value={query}
          onChangeText={setQuery}
          placeholder="Quest name"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {characterProgress ? (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Quest filter"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}
          >
            {QUEST_FILTERS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={filter === value}
                onPress={() => setFilter(value)}
              />
            ))}
          </View>
        ) : null}
        {summary ? (
          <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
            {summary}
          </Text>
        ) : null}
        {ready && !characterProgress && !ready.progressError ? (
          <Banner
            tone="info"
            message="Add a character to see which quests you can start and mark the ones you have done."
          />
        ) : null}
        {ready?.progressError ? (
          <Banner
            tone="warning"
            message="Could not load your quest progress, so statuses are hidden."
          />
        ) : null}
        {ready?.fromCache ? (
          <Banner tone="warning" message="You are offline. Showing saved quest data." />
        ) : null}
        {freshness?.isStale ? (
          <Banner
            tone="info"
            message="Quest data has not refreshed for a while and may be out of date."
          />
        ) : null}
      </View>

      {planner.status === 'loading' ? (
        <View accessibilityLabel="Loading quests" style={{ gap: theme.spacing.xs }}>
          {SKELETON_ROWS.map((row) => (
            <Skeleton key={row} width="100%" height={56} />
          ))}
        </View>
      ) : null}
      {planner.status === 'unavailable' ? (
        <EmptyState title="Quest data is not available yet" message="Please check back shortly." />
      ) : null}
      {planner.status === 'error' ? (
        <EmptyState title="Could not load quests" message="Check your connection and try again." />
      ) : null}
      {ready ? (
        <FlashList
          data={results}
          keyExtractor={(quest) => quest.number}
          renderItem={({ item }) => (
            <QuestRow quest={item} status={rowStatus(item.title)} onPress={openQuest} />
          )}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.xs }} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: theme.spacing.xl }}
          ListEmptyComponent={
            <EmptyState
              title={hasQuery ? 'No matching quests' : 'Nothing here yet'}
              message={
                hasQuery
                  ? 'Try a shorter name, or a different filter.'
                  : activeFilter === 'done'
                    ? 'Open a quest and mark it as done to see it here.'
                    : 'No quests match this filter yet.'
              }
            />
          }
          ListFooterComponent={
            <View style={{ paddingTop: theme.spacing.md }}>
              <DexAttribution subject="Quest data" freshnessLabel={freshness?.label ?? null} />
            </View>
          }
        />
      ) : null}
    </>
  );
}
