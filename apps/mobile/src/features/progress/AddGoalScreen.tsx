import { zodResolver } from '@hookform/resolvers/zod';
import { MAX_GOALS_PER_CHARACTER, SKILLS } from '@runedex/contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useGoals } from '@/hooks/useGoals';
import { useSelectedCharacter } from '@/hooks/useSelectedCharacter';
import { addSkillGoal } from '@/services/goalService';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { messageForError } from '@/utils/errorMessages';
import { addGoalFormSchema, type AddGoalFormInput, type AddGoalFormValues } from './addGoalSchema';

export function AddGoalScreen() {
  const theme = useTheme();
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const result = useSelectedCharacter();
  const characterId = result.status === 'ready' ? result.character.id : null;
  const goals = useGoals(characterId);
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AddGoalFormInput, unknown, AddGoalFormValues>({
    resolver: zodResolver(addGoalFormSchema),
    defaultValues: { skill: 'attack', targetLevel: '' },
  });
  const selectedSkill = useWatch({ control, name: 'skill' });

  const back = <Button variant="ghost" label="Cancel" onPress={() => router.back()} />;
  if (result.status !== 'ready' || !uid || !characterId) {
    return (
      <Screen title="New goal" action={back}>
        <EmptyState
          title="Add a character first"
          message="Goals are set for one of your characters."
        />
      </Screen>
    );
  }

  const current = result.state?.skills[selectedSkill];
  const goalCount = goals.status === 'ready' ? goals.goals.length : 0;
  const atLimit = goalCount >= MAX_GOALS_PER_CHARACTER;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    if (current?.level != null && values.targetLevel <= current.level) {
      setError(`You are already level ${current.level}. Choose a higher target.`);
      return;
    }
    try {
      await addSkillGoal(uid, characterId, { targetType: 'skillLevel', ...values });
      router.back();
    } catch (caught) {
      setError(messageForError(caught));
    }
  });

  return (
    <Screen title="New goal" action={back}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
        >
          <Controller
            control={control}
            name="skill"
            render={({ field: { onChange, value } }) => (
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Skill"
                style={{ gap: theme.spacing.xs }}
              >
                <Text style={[theme.typography.caption, { color: theme.colours.textSecondary }]}>
                  Skill
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
                  {SKILLS.map(({ key, name }) => (
                    <Chip
                      key={key}
                      label={name}
                      selected={value === key}
                      onPress={() => onChange(key)}
                    />
                  ))}
                </View>
              </View>
            )}
          />
          <Text style={[theme.typography.body, { color: theme.colours.textSecondary }]}>
            {current?.level != null
              ? `You are level ${current.level}.`
              : 'Your current level in this skill is not known yet.'}
          </Text>
          <Controller
            control={control}
            name="targetLevel"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Target level"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="e.g. 85"
                error={errors.targetLevel?.message}
              />
            )}
          />
          {atLimit ? (
            <Banner
              tone="info"
              message={`You can have up to ${MAX_GOALS_PER_CHARACTER} goals. Clear one to add another.`}
            />
          ) : null}
          {error ? <Banner tone="danger" message={error} /> : null}
          <Button label="Add goal" onPress={onSubmit} loading={isSubmitting} disabled={atLimit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
