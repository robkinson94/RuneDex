import { wikiItemUrl } from '@runedex/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { useItemReference } from '@/hooks/useItemReference';
import { useNow } from '@/hooks/useNow';
import { useReferenceStore } from '@/store/referenceStore';
import { useTheme } from '@/theme';
import { describeFreshness } from '@/utils/freshness';
import { DexAttribution } from './DexAttribution';
import { formatGp } from './format';

interface FactProps {
  label: string;
  value: string;
}

function Fact({ label, value }: FactProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: theme.spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: theme.colours.border,
      }}
    >
      <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>{label}</Text>
      <Text style={[theme.typography.body, { color: theme.colours.textPrimary }]}>{value}</Text>
    </View>
  );
}

export function ItemDetailScreen() {
  useItemReference();
  const theme = useTheme();
  const router = useRouter();
  const now = useNow(60_000);
  const params = useLocalSearchParams<{ id: string }>();
  const itemId = Number(params.id);
  const status = useReferenceStore((state) => state.status);
  const manifest = useReferenceStore((state) => state.manifest);
  const item = useReferenceStore((state) => state.itemsById.get(itemId) ?? null);
  const freshness = manifest ? describeFreshness(manifest.fetchedAt, now, Infinity) : null;
  const back = <Button variant="ghost" label="Back" onPress={() => router.back()} />;

  if (status === 'idle' || status === 'loading') {
    return (
      <Screen title="Item" action={back}>
        <View accessibilityLabel="Loading item" style={{ gap: theme.spacing.sm }}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="100%" height={120} />
        </View>
      </Screen>
    );
  }

  if (!item) {
    return (
      <Screen title="Item" action={back}>
        <EmptyState
          title="Item not found"
          message="It may have been removed from the reference data."
        />
      </Screen>
    );
  }

  return (
    <Screen title="Item" action={back}>
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.md, paddingBottom: theme.spacing.xl }}
      >
        <View style={{ gap: theme.spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.title, { color: theme.colours.textPrimary }]}
          >
            {item.name}
          </Text>
          <Text
            style={[
              theme.typography.body,
              { color: theme.colours.textSecondary, fontStyle: 'italic' },
            ]}
          >
            {item.examine}
          </Text>
        </View>
        <View>
          <Fact label="Membership" value={item.members ? 'Members' : 'Free-to-play'} />
          <Fact label="Value" value={formatGp(item.value)} />
          <Fact label="High alchemy" value={formatGp(item.highAlch)} />
          <Fact label="Low alchemy" value={formatGp(item.lowAlch)} />
          <Fact
            label="GE buy limit"
            value={item.buyLimit === null ? 'Unknown' : `${item.buyLimit} per 4 hours`}
          />
          <Fact label="Item ID" value={String(item.id)} />
        </View>
        <Button
          variant="secondary"
          label="View on the OSRS Wiki"
          accessibilityHint="Opens the item page in your browser"
          onPress={() => void Linking.openURL(wikiItemUrl(item.id))}
        />
        <DexAttribution freshnessLabel={freshness?.label ?? null} />
      </ScrollView>
    </Screen>
  );
}
