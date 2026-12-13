import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { TextField } from '@/components/TextField';
import { useItemReference } from '@/hooks/useItemReference';
import { useNow } from '@/hooks/useNow';
import { useReferenceStore } from '@/store/referenceStore';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import { searchItems, type MembersFilter } from '@/utils/searchItems';
import { DexAttribution } from './DexAttribution';
import { formatCount } from './format';
import { ItemRow } from './ItemRow';

const FILTERS: ReadonlyArray<{ value: MembersFilter; label: string }> = [
  { value: 'all', label: 'All items' },
  { value: 'free', label: 'Free-to-play' },
  { value: 'members', label: 'Members' },
];

/** Reference data changes slowly; label it stale only after two days. */
const REFERENCE_STALE_AFTER_MS = 2 * 24 * 60 * 60 * 1000;
const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];

export function DexScreen() {
  useItemReference();
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(60_000);
  const status = useReferenceStore((state) => state.status);
  const manifest = useReferenceStore((state) => state.manifest);
  const fromCache = useReferenceStore((state) => state.fromCache);
  const searchIndex = useReferenceStore((state) => state.searchIndex);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MembersFilter>('all');
  const deferredQuery = useDeferredValue(query);

  const results = useMemo(
    () => searchItems(searchIndex, deferredQuery, filter),
    [searchIndex, deferredQuery, filter],
  );
  const freshness = manifest
    ? describeFreshness(manifest.fetchedAt, now, REFERENCE_STALE_AFTER_MS)
    : null;
  const hasQuery = deferredQuery.trim().length > 0;

  return (
    <Screen title="Dex">
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={{ gap: theme.spacing.sm, paddingBottom: theme.spacing.sm }}>
          <TextField
            label="Search items"
            value={query}
            onChangeText={setQuery}
            placeholder="Name or item ID"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Membership filter"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}
          >
            {FILTERS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                selected={filter === value}
                onPress={() => setFilter(value)}
              />
            ))}
          </View>
          {fromCache && status === 'ready' ? (
            <Banner tone="warning" message="You are offline. Showing saved item data." />
          ) : null}
          {freshness?.isStale ? (
            <Banner
              tone="info"
              message="Item data has not refreshed for a while and may be out of date."
            />
          ) : null}
        </View>

        {status === 'idle' || status === 'loading' ? (
          <View accessibilityLabel="Loading items" style={{ gap: theme.spacing.xs }}>
            {SKELETON_ROWS.map((row) => (
              <Skeleton key={row} width="100%" height={56} />
            ))}
          </View>
        ) : null}
        {status === 'unavailable' ? (
          <EmptyState title="Item data is not available yet" message="Please check back shortly." />
        ) : null}
        {status === 'error' ? (
          <EmptyState title="Could not load items" message="Check your connection and try again." />
        ) : null}
        {status === 'ready' ? (
          <FlatList
            data={results}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <ItemRow item={item} onPress={(id) => router.push(`/dex/item/${id}`)} />
            )}
            ItemSeparatorComponent={() => <View style={{ height: theme.spacing.xs }} />}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            initialNumToRender={15}
            windowSize={7}
            contentContainerStyle={{ gap: 0, paddingBottom: theme.spacing.xl }}
            ListEmptyComponent={
              <EmptyState
                title={hasQuery ? 'No matching items' : 'Search the Dex'}
                message={
                  hasQuery
                    ? 'Try a shorter name, or a different membership filter.'
                    : `Search ${formatCount(manifest?.itemCount ?? 0)} items by name or ID.`
                }
              />
            }
            ListFooterComponent={
              <View style={{ paddingTop: theme.spacing.md }}>
                <DexAttribution freshnessLabel={freshness?.label ?? null} />
              </View>
            }
          />
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
