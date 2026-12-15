import Ionicons from '@expo/vector-icons/Ionicons';
import type { RequirementStatus } from '@runedex/domain';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme';

interface RequirementRowProps {
  status: RequirementStatus;
  title: string;
  detail: string | null;
  /** Set for quest prerequisites, which open that quest. */
  onPress?: () => void;
}

const STATUS_WORDS: Readonly<Record<RequirementStatus, string>> = {
  met: 'Met',
  unmet: 'Not met',
  unknown: 'Unknown',
  unchecked: 'Not checked by RuneDex',
};

export function RequirementRow({ status, title, detail, onPress }: RequirementRowProps) {
  const theme = useTheme();
  const { colours } = theme;
  const icon = {
    met: { name: 'checkmark-circle', colour: colours.success },
    unmet: { name: 'close-circle', colour: colours.danger },
    unknown: { name: 'help-circle', colour: colours.warning },
    unchecked: { name: 'ellipse-outline', colour: colours.textSecondary },
  } as const;
  const { name, colour } = icon[status];
  const label = `${STATUS_WORDS[status]}: ${title}.${detail ? ` ${detail}.` : ''}`;

  const content = (
    <>
      <Ionicons name={name} size={20} color={colour} style={{ marginTop: theme.spacing.xxs }} />
      <View style={styles.text}>
        <Text style={[theme.typography.body, { color: colours.textPrimary }]}>{title}</Text>
        {detail ? (
          <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>{detail}</Text>
        ) : null}
      </View>
      {onPress ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colours.textSecondary}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
    </>
  );
  const rowStyle = {
    minHeight: theme.minTouchTarget,
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colours.border,
  };

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={[styles.row, rowStyle]}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens this quest"
      onPress={onPress}
      style={({ pressed }) => [styles.row, rowStyle, pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  text: { flex: 1 },
});
