import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
}

export function TextField({ label, error, ...inputProps }: TextFieldProps) {
  const theme = useTheme();
  const { colours } = theme;
  return (
    <View style={{ gap: theme.spacing.xxs }}>
      <Text style={[theme.typography.caption, { color: colours.textSecondary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colours.textSecondary}
        selectionColor={colours.accent}
        style={[
          theme.typography.body,
          styles.input,
          {
            minHeight: theme.minTouchTarget,
            color: colours.textPrimary,
            backgroundColor: colours.surface,
            borderColor: error ? colours.danger : colours.border,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.sm,
          },
        ]}
        {...inputProps}
      />
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[theme.typography.caption, { color: colours.danger }]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1 },
});
