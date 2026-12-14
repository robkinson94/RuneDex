import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { useTheme, type Theme } from '@/theme';

export type FrameVariant = 'gold' | 'bronze' | 'parchment';

interface FrameProps extends Pick<
  ViewProps,
  'accessible' | 'accessibilityLabel' | 'accessibilityRole'
> {
  children: ReactNode;
  variant?: FrameVariant;
  /** Inner padding; defaults to the medium spacing step. */
  padding?: number;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}

const BORDER = 1.5;

function borderColours(theme: Theme, variant: FrameVariant): [string, string] {
  const { colours } = theme;
  switch (variant) {
    case 'gold':
      return [colours.goldLight, colours.goldDark];
    case 'parchment':
      return [colours.goldLight, colours.parchmentEdge];
    case 'bronze':
      return [colours.border, colours.accentMuted];
  }
}

/**
 * Bevelled panel drawn in code (no image textures): a gradient border with an inner highlight
 * on top and shadow below, evoking classic game interface frames in original styling.
 */
export function Frame({
  children,
  variant = 'bronze',
  padding,
  style,
  innerStyle,
  ...accessibility
}: FrameProps) {
  const theme = useTheme();
  const { colours, radius } = theme;
  const inner = variant === 'parchment' ? colours.parchment : colours.surface;

  return (
    <LinearGradient
      {...accessibility}
      colors={borderColours(theme, variant)}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ borderRadius: radius.md, padding: BORDER }, style]}
    >
      <View
        style={[
          styles.inner,
          {
            backgroundColor: inner,
            borderRadius: radius.md - BORDER,
            borderTopColor: colours.bevelHighlight,
            borderBottomColor: colours.bevelShadow,
            padding: padding ?? theme.spacing.md,
          },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  inner: { flexGrow: 1, borderTopWidth: 1, borderBottomWidth: 1 },
});
