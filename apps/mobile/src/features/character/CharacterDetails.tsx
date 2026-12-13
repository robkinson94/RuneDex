import type { Character, CharacterState } from '@runedex/contracts';
import { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { TextField } from '@/components/TextField';
import { HISCORES_STALE_AFTER_MS } from '@/constants/config';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import { ACCOUNT_TYPE_LABELS } from './accountTypes';
import { SkillsGrid } from './SkillsGrid';

interface CharacterDetailsProps {
  character: Character;
  state: CharacterState | null;
  fromCache: boolean;
  now: Date;
  refreshing: boolean;
  refreshError: string | null;
  /** Set when the Hiscores no longer know this name, so we offer a rename. */
  needsRename: boolean;
  onRefresh: () => void;
  onRename: (rsn: string) => void;
}

const numberFormat = new Intl.NumberFormat('en-GB');

export function CharacterDetails({
  character,
  state,
  fromCache,
  now,
  refreshing,
  refreshError,
  needsRename,
  onRefresh,
  onRename,
}: CharacterDetailsProps) {
  const theme = useTheme();
  const { colours } = theme;
  const [newRsn, setNewRsn] = useState('');
  const freshness = state
    ? describeFreshness(state.observedAt, now, HISCORES_STALE_AFTER_MS)
    : null;
  const sourceLabel = state?.source === 'runelite' ? 'RuneLite sync' : 'Public Hiscores';

  return (
    <ScrollView
      contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colours.accent}
          accessibilityLabel="Pull to refresh from the Hiscores"
        />
      }
    >
      <View style={{ gap: theme.spacing.xxs }}>
        <Text
          accessibilityRole="header"
          style={[theme.typography.title, { color: colours.textPrimary }]}
        >
          {character.rsn}
        </Text>
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          {ACCOUNT_TYPE_LABELS[character.accountType]}
          {character.ownershipStatus === 'publicLookup'
            ? ' · Hiscores only'
            : ' · Synced with RuneLite'}
        </Text>
        <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
          {sourceLabel}
          {freshness ? ` · ${freshness.label}` : ''}
        </Text>
      </View>

      {fromCache ? (
        <Banner
          tone="warning"
          message="You are offline. Showing the last saved data, which may be out of date."
        />
      ) : null}
      {freshness?.isStale ? (
        <Banner tone="info" message="This data is more than a day old. Pull down to refresh." />
      ) : null}
      {refreshError ? <Banner tone="danger" message={refreshError} /> : null}

      {needsRename ? (
        <View style={{ gap: theme.spacing.sm }}>
          <TextField
            label="New RuneScape name"
            value={newRsn}
            onChangeText={setNewRsn}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={12}
          />
          <Button label="Update name" onPress={() => onRename(newRsn)} loading={refreshing} />
        </View>
      ) : null}

      {state ? (
        <>
          <View
            accessible
            accessibilityLabel={
              state.overall.level != null
                ? `Total level ${state.overall.level}`
                : 'Total level not ranked on the Hiscores'
            }
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              backgroundColor: colours.surface,
              borderRadius: theme.radius.md,
              padding: theme.spacing.md,
            }}
          >
            <View>
              <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
                Total level
              </Text>
              <Text style={[theme.typography.title, { color: colours.accent }]}>
                {state.overall.level ?? '–'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
                Total XP
              </Text>
              <Text style={[theme.typography.subtitle, { color: colours.textPrimary }]}>
                {state.overall.xp != null ? numberFormat.format(state.overall.xp) : '–'}
              </Text>
            </View>
          </View>
          <SkillsGrid skills={state.skills} />
        </>
      ) : (
        <EmptyState
          title="No skills yet"
          message="Pull down to load your skills from the Hiscores."
        />
      )}

      <Button
        variant="secondary"
        label="Refresh from Hiscores"
        onPress={onRefresh}
        loading={refreshing}
      />
    </ScrollView>
  );
}
