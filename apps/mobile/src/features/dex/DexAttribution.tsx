import { REFERENCE_LICENCE } from '@runedex/contracts';
import { Text } from 'react-native';
import { useTheme } from '@/theme';

interface DexAttributionProps {
  freshnessLabel: string | null;
}

/** Licence attribution for wiki-derived data (CC BY-NC-SA 3.0, ADR-007). */
export function DexAttribution({ freshnessLabel }: DexAttributionProps) {
  const theme = useTheme();
  return (
    <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
      Item data from the Old School RuneScape Wiki, licensed {REFERENCE_LICENCE}.
      {freshnessLabel ? ` ${freshnessLabel}.` : ''}
    </Text>
  );
}
