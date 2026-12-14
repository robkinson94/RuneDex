import { Text } from 'react-native';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { useTheme } from '@/theme';

interface ReportedRsnCardProps {
  currentRsn: string;
  reportedRsn: string;
  confirming: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
}

/**
 * RuneLite reported a different name for this character. Names are never changed silently
 * (SPEC §7): the player confirms the new one here.
 */
export function ReportedRsnCard({
  currentRsn,
  reportedRsn,
  confirming,
  errorMessage,
  onConfirm,
}: ReportedRsnCardProps) {
  const theme = useTheme();
  const { colours } = theme;
  return (
    <Frame variant="gold" innerStyle={{ gap: theme.spacing.xs }}>
      <Text
        accessibilityRole="header"
        style={[theme.typography.subtitle, { color: colours.textPrimary }]}
      >
        New name spotted
      </Text>
      <Text style={[theme.typography.body, { color: colours.textPrimary }]}>
        RuneLite reports this character as “{reportedRsn}”, but RuneDex has it as “{currentRsn}”. If
        you changed your name, update it here. The old name is kept in the history.
      </Text>
      {errorMessage ? (
        <Text
          accessibilityRole="alert"
          style={[theme.typography.caption, { color: colours.danger }]}
        >
          {errorMessage}
        </Text>
      ) : null}
      <Button
        label={`Update to ${reportedRsn}`}
        accessibilityHint={`Renames this character from ${currentRsn} to ${reportedRsn}`}
        loading={confirming}
        onPress={onConfirm}
      />
    </Frame>
  );
}
