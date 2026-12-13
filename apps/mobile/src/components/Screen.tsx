import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

interface ScreenProps {
  title: string;
  children: ReactNode;
}

export function Screen({ title, children }: ScreenProps) {
  const theme = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.root, { backgroundColor: theme.colours.background }]}
    >
      <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.lg }}>
        <Text
          accessibilityRole="header"
          style={[theme.typography.display, { color: theme.colours.textPrimary }]}
        >
          {title}
        </Text>
      </View>
      <View style={[styles.body, { padding: theme.spacing.md }]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
