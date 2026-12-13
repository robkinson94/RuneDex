import { useEffect, useState } from 'react';
import { Animated, type DimensionValue } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTheme } from '@/theme';

interface SkeletonProps {
  width: DimensionValue;
  height: number;
}

/** Loading placeholder. Pulses gently unless the user prefers reduced motion. */
export function Skeleton({ width, height }: SkeletonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.6);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width,
        height,
        opacity,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colours.surfaceRaised,
      }}
    />
  );
}
