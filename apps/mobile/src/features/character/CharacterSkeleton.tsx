import { View } from 'react-native';
import { Skeleton } from '@/components/Skeleton';
import { useTheme } from '@/theme';

const PLACEHOLDER_TILES = Array.from({ length: 12 }, (_, index) => index);

export function CharacterSkeleton() {
  const theme = useTheme();
  return (
    <View accessibilityLabel="Loading character" style={{ gap: theme.spacing.md }}>
      <Skeleton width="60%" height={28} />
      <Skeleton width="40%" height={16} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
        {PLACEHOLDER_TILES.map((tile) => (
          <View key={tile} style={{ flexBasis: '31%', flexGrow: 1 }}>
            <Skeleton width="100%" height={92} />
          </View>
        ))}
      </View>
    </View>
  );
}
