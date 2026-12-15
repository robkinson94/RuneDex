import { REFERENCE_LICENCE } from '@runedex/contracts';
import { Text } from 'react-native';
import { useTheme } from '@/theme';

interface DexAttributionProps {
  freshnessLabel: string | null;
  /** What the data is, e.g. "Item data" or "Quest data". */
  subject?: string;
}

/** Licence attribution for wiki-derived data (CC BY-NC-SA 3.0, ADR-007 and ADR-009). */
export function DexAttribution({ freshnessLabel, subject = 'Item data' }: DexAttributionProps) {
  const theme = useTheme();
  return (
    <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
      {subject} from the Old School RuneScape Wiki, licensed {REFERENCE_LICENCE}.
      {freshnessLabel ? ` ${freshnessLabel}.` : ''}
    </Text>
  );
}
