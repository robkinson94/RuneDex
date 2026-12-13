import { accountTypeSchema } from '@runedex/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useTheme } from '@/theme';
import { ACCOUNT_TYPE_LABELS } from './accountTypes';
import { addCharacterSchema, type AddCharacterValues } from './addCharacterSchema';

interface AddCharacterFormProps {
  onSubmit: (values: AddCharacterValues) => Promise<void>;
  errorMessage: string | null;
}

export function AddCharacterForm({ onSubmit, errorMessage }: AddCharacterFormProps) {
  const theme = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AddCharacterValues>({
    resolver: zodResolver(addCharacterSchema),
    defaultValues: { rsn: '', accountType: 'normal' },
  });

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
        Enter your RuneScape name to load your skills from the public Hiscores. No password needed.
      </Text>
      <Controller
        control={control}
        name="rsn"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="RuneScape name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={12}
            returnKeyType="search"
            error={errors.rsn?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="accountType"
        render={({ field: { onChange, value } }) => (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Account type"
            style={{ gap: theme.spacing.xs }}
          >
            <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
              Account type
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
              {accountTypeSchema.options.map((type) => (
                <Chip
                  key={type}
                  label={ACCOUNT_TYPE_LABELS[type]}
                  selected={value === type}
                  onPress={() => onChange(type)}
                />
              ))}
            </View>
          </View>
        )}
      />
      {errorMessage ? <Banner tone="danger" message={errorMessage} /> : null}
      <Button label="Look up character" onPress={handleSubmit(onSubmit)} loading={isSubmitting} />
    </View>
  );
}
