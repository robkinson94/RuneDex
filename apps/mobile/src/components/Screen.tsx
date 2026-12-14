import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { Divider } from './Divider';

interface ScreenProps {
  title: string;
  children: ReactNode;
  /** Optional control shown at the trailing edge of the title row. */
  action?: ReactNode;
}

export function Screen({ title, children, action }: ScreenProps) {
  const theme = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.root, { backgroundColor: theme.colours.background }]}
    >
      <View
        style={{
          paddingHorizontal: theme.spacing.md,
          paddingTop: theme.spacing.lg,
          gap: theme.spacing.xs,
        }}
      >
        <View style={styles.header}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            // Fill the row's free width: iOS can under-measure custom-font text in a row and clip it.
            style={[theme.typography.display, styles.title, { color: theme.colours.textPrimary }]}
          >
            {title}
          </Text>
          {action}
        </View>
        <Divider />
      </View>
      <View style={[styles.body, { padding: theme.spacing.md }]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  body: { flex: 1 },
});
