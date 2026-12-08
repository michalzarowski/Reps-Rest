import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, FormField, ScreenContainer } from '@/components';
import { useWorkoutPlans } from '@/context';
import { describeExercise } from '@/utils/exercises';
import { formatReps, parsePlanItemForm, REST_MAX_SECONDS } from '@/utils/workoutPlans';

/** Sets / reps / rest / notes for one exercise of the plan being edited. */
export function PlanItemFormScreen() {
  const params = useLocalSearchParams<{ itemId?: string | string[] }>();
  const itemId = Array.isArray(params.itemId) ? params.itemId[0] : params.itemId;
  const { draft, updateDraftItemParams, removeDraftItemById } = useWorkoutPlans();
  const item = draft?.items.find((i) => i.id === itemId);

  const [setsText, setSetsText] = useState(item ? String(item.sets) : '3');
  const [repsText, setRepsText] = useState(item ? formatReps(item).replace('–', '-') : '8-12');
  const [restText, setRestText] = useState(item ? String(item.restSeconds) : '90');
  const [notesText, setNotesText] = useState(item?.notes ?? '');
  const [errors, setErrors] = useState<string[]>([]);

  if (!draft || !item || !itemId) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="info"
          title="Nie znaleziono ćwiczenia"
          description="To ćwiczenie nie jest już w edytowanym planie."
          actionLabel="Wróć"
          onActionPress={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const onSave = () => {
    const parsed = parsePlanItemForm({ setsText, repsText, restText, notesText });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    updateDraftItemParams(itemId, parsed.draft);
    router.back();
  };

  const description = describeExercise(item.exercise);

  return (
    <ScreenContainer>
      <Stack.Screen options={{ title: 'Ustawienia ćwiczenia' }} />

      <View className="mb-5">
        <Text className="text-title text-text-primary">{item.exercise.name}</Text>
        {description ? (
          <Text className="mt-1 text-label text-text-secondary">{description}</Text>
        ) : null}
      </View>

      {errors.length > 0 ? (
        <View className="mb-4">
          <ErrorState message="Popraw dane" details={errors} />
        </View>
      ) : null}

      <View className="gap-4">
        <View className="flex-row gap-3">
          <View className="flex-1">
            <FormField
              label="Serie"
              value={setsText}
              onChangeText={setSetsText}
              keyboardType="number-pad"
              inputMode="numeric"
              selectTextOnFocus
              maxLength={2}
            />
          </View>
          <View className="flex-1">
            <FormField
              label="Powtórzenia"
              value={repsText}
              onChangeText={setRepsText}
              placeholder="8-12"
              keyboardType="numbers-and-punctuation"
              selectTextOnFocus
              maxLength={7}
            />
          </View>
        </View>
        <Text className="-mt-2 text-label text-text-muted">
          Powtórzenia: jedna liczba (np. 5) albo zakres (np. 8-12).
        </Text>
        <FormField
          label="Przerwa między seriami"
          hint={`Od 0 do ${REST_MAX_SECONDS} s (np. 90 = 1,5 min)`}
          value={restText}
          onChangeText={setRestText}
          keyboardType="number-pad"
          inputMode="numeric"
          selectTextOnFocus
          maxLength={3}
          trailing={<Text className="text-body text-text-secondary">s</Text>}
        />
        <FormField
          label="Notatka (opcjonalnie)"
          value={notesText}
          onChangeText={setNotesText}
          placeholder="np. tempo 3-0-1, pauza na klatce"
          multiline
          maxLength={200}
        />
      </View>

      <View className="mt-6 gap-2">
        <Button label="Zapisz ustawienia" onPress={onSave} />
        <Button
          label="Usuń z planu"
          variant="danger"
          icon="trash"
          onPress={() => {
            removeDraftItemById(itemId);
            router.back();
          }}
        />
        <Button label="Anuluj" variant="ghost" onPress={() => router.back()} />
      </View>
    </ScreenContainer>
  );
}
