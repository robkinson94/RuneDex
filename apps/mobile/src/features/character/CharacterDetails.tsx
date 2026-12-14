import type { Character, CharacterState, ReferenceItem } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { TextField } from '@/components/TextField';
import { HISCORES_STALE_AFTER_MS } from '@/constants/config';
import { useTheme } from '@/theme';
import { describeConnection } from '@/utils/connection';
import { describeFreshness } from '@/utils/freshness';
import { sessionXp } from '@/utils/sessionXp';
import { ACCOUNT_TYPE_LABELS } from './accountTypes';
import { ConnectionBadge } from './ConnectionBadge';
import { EquipmentList } from './EquipmentList';
import { InventoryGrid } from './InventoryGrid';
import { SessionXpCard } from './SessionXpCard';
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
  itemsById: ReadonlyMap<number, ReferenceItem>;
  onRefresh: () => void;
  onRename: (rsn: string) => void;
}

const numberFormat = new Intl.NumberFormat('en-GB');

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text
        accessibilityRole="header"
        style={[theme.typography.subtitle, { color: theme.colours.textPrimary }]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

export function CharacterDetails({
  character,
  state,
  fromCache,
  now,
  refreshing,
  refreshError,
  needsRename,
  itemsById,
  onRefresh,
  onRename,
}: CharacterDetailsProps) {
  const theme = useTheme();
  const { colours } = theme;
  const router = useRouter();
  const [newRsn, setNewRsn] = useState('');
  const isPaired = character.ownershipStatus === 'paired';
  const connection = state ? describeConnection(state, now) : null;
  const session = state ? sessionXp(state) : null;
  const freshness = state
    ? describeFreshness(
        connection && state.lastHeartbeatAt ? state.lastHeartbeatAt : state.observedAt,
        now,
        HISCORES_STALE_AFTER_MS,
      )
    : null;

  return (
    <ScrollView
      contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      refreshControl={
        isPaired ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colours.accent}
            accessibilityLabel="Pull to refresh from the Hiscores"
          />
        )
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
          {isPaired ? ' · Paired with RuneLite' : ' · Hiscores only'}
        </Text>
        {connection && freshness ? (
          <ConnectionBadge connection={connection} freshnessLabel={freshness.label} />
        ) : (
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>
            Public Hiscores{freshness ? ` · ${freshness.label}` : ''}
          </Text>
        )}
      </View>

      {fromCache ? (
        <Banner
          tone="warning"
          message="You are offline. Showing the last saved data, which may be out of date."
        />
      ) : null}
      {connection === 'stale' ? (
        <Banner
          tone="warning"
          message="RuneLite has not been in touch for over two minutes. Showing the last known state."
        />
      ) : null}
      {!connection && freshness?.isStale ? (
        <Banner tone="info" message="This data is more than a day old. Pull down to refresh." />
      ) : null}
      {character.reportedRsn ? (
        <Banner
          tone="info"
          message={`RuneLite reports this character's name as “${character.reportedRsn}”. Name confirmation is coming soon.`}
        />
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

      {!isPaired ? (
        <Button
          variant="secondary"
          label="Pair RuneLite to sync inventory"
          accessibilityHint="Shows a code to enter in the RuneDex RuneLite plugin"
          onPress={() => router.push('/pair')}
        />
      ) : null}

      {session ? <SessionXpCard session={session} /> : null}

      {state?.equipment ? (
        <Section title="Equipment">
          <EquipmentList slots={state.equipment} itemsById={itemsById} />
        </Section>
      ) : null}
      {state?.inventory ? (
        <Section title="Inventory">
          <InventoryGrid slots={state.inventory} itemsById={itemsById} />
        </Section>
      ) : null}

      {state ? (
        <Section title="Skills">
          <View
            accessible
            accessibilityLabel={
              state.overall.level != null
                ? `Total level ${state.overall.level}`
                : 'Total level not known'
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
          <SkillsGrid skills={state.skills} gainedBySkill={session?.bySkill} />
        </Section>
      ) : (
        <EmptyState
          title="No skills yet"
          message={
            isPaired
              ? 'Log in with RuneLite to sync your character.'
              : 'Pull down to load your skills from the Hiscores.'
          }
        />
      )}

      {!isPaired ? (
        <Button
          variant="secondary"
          label="Refresh from Hiscores"
          onPress={onRefresh}
          loading={refreshing}
        />
      ) : null}
    </ScrollView>
  );
}
