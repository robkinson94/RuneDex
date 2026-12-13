import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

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
        style={[
          styles.header,
          { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.lg },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[theme.typography.display, { color: theme.colours.textPrimary }]}
        >
          {title}
        </Text>
        {action}
      </View>
      <View style={[styles.body, { padding: theme.spacing.md }]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  body: { flex: 1 },
});
