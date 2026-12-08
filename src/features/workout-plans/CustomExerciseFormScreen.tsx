import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import {
  Button,
  ErrorState,
  FormField,
  ScreenContainer,
  confirmAction,
  showMessage,
} from '@/components';
import { useWorkoutPlans } from '@/context';
import { EXERCISE_CATEGORIES, parseList, validateCustomExerciseDraft } from '@/utils/exercises';
import { countPlansUsingExercise } from '@/utils/workoutPlans';

import { FilterChips } from './FilterChips';

const CATEGORY_OPTIONS = [
  { value: 'none', label: 'Bez kategorii' },
  ...EXERCISE_CATEGORIES.map((c) => ({ value: c.label, label: c.label })),
];

/** Add (and add to the open plan) or edit a custom exercise (`?id=` edits). */
export function CustomExerciseFormScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const exerciseId = Array.isArray(params.id) ? params.id[0] : params.id;
  const isEdit = Boolean(exerciseId);

  const {
    customExercises,
    plans,
    draft,
    hasLoaded,
    isSaving,
    error,
    clearError,
    addCustomExercise,
    updateCustomExercise,
    deleteCustomExercise,
    addExerciseToPlanDraft,
  } = useWorkoutPlans();
  const existing = useMemo(
    () => (exerciseId ? customExercises.find((e) => e.id === exerciseId) : undefined),
    [customExercises, exerciseId],
  );

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState(existing?.category ?? 'none');
  const [muscles, setMuscles] = useState(existing?.muscleGroups.join(', ') ?? '');
  const [equipment, setEquipment] = useState(existing?.equipment.join(', ') ?? '');
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const submittingRef = useRef(false);

  const prefilledRef = useRef(Boolean(existing));
  useEffect(() => {
    if (existing && !prefilledRef.current) {
      prefilledRef.current = true;
      setName(existing.name);
      setCategory(existing.category ?? 'none');
      setMuscles(existing.muscleGroups.join(', '));
      setEquipment(existing.equipment.join(', '));
    }
  }, [existing]);

  useEffect(() => {
    if (isEdit && hasLoaded && !existing && !submittingRef.current) {
      showMessage('Brak ćwiczenia', 'Nie znaleziono ćwiczenia do edycji.', () => router.back());
    }
  }, [existing, hasLoaded, isEdit]);

  const onSubmit = async () => {
    if (submittingRef.current || isSaving) return;
    clearError();
    const parsed = validateCustomExerciseDraft(
      {
        name,
        category: category === 'none' ? null : category,
        muscleGroups: parseList(muscles),
        equipment: parseList(equipment),
      },
      customExercises,
      exerciseId ?? null,
    );
    if (!parsed.ok) {
      setFieldErrors(parsed.errors);
      return;
    }
    setFieldErrors([]);
    submittingRef.current = true;
    try {
      if (isEdit && exerciseId) {
        await updateCustomExercise(exerciseId, parsed.draft);
      } else {
        const created = await addCustomExercise(parsed.draft);
        if (draft) addExerciseToPlanDraft(created);
      }
      router.back();
    } catch {
      showMessage('Zapis nieudany', 'Ćwiczenie nie zostało zapisane. Spróbuj ponownie.');
    } finally {
      submittingRef.current = false;
    }
  };

  const onDelete = async () => {
    if (!exerciseId || !existing) return;
    const used = countPlansUsingExercise(plans, exerciseId);
    const confirmed = await confirmAction({
      title: 'Usuń ćwiczenie',
      message:
        used > 0
          ? `Ćwiczenie zniknie z listy własnych. Plany, które już je zawierają (${used}), zachowają je bez zmian.`
          : 'Usunąć to ćwiczenie z listy własnych?',
      confirmLabel: 'Usuń',
      destructive: true,
    });
    if (!confirmed) return;
    submittingRef.current = true;
    try {
      await deleteCustomExercise(exerciseId);
      router.back();
    } catch {
      showMessage('Błąd', 'Nie udało się usunąć ćwiczenia.');
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <ScreenContainer>
      <Stack.Screen options={{ title: isEdit ? 'Edytuj ćwiczenie' : 'Własne ćwiczenie' }} />

      {error ? (
        <View className="mb-4">
          <ErrorState message={error} />
        </View>
      ) : null}
      {fieldErrors.length > 0 ? (
        <View className="mb-4">
          <ErrorState message="Popraw dane formularza" details={fieldErrors} />
        </View>
      ) : null}

      <View className="gap-4">
        <FormField
          label="Nazwa"
          value={name}
          onChangeText={setName}
          placeholder="np. Wiosłowanie hantlem w opadzie"
          autoFocus={!isEdit}
          maxLength={80}
        />
        <View>
          <Text className="mb-2 text-label font-medium text-text-secondary">Kategoria</Text>
          <FilterChips
            accessibilityLabel="Kategoria ćwiczenia"
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={setCategory}
          />
        </View>
        <FormField
          label="Mięśnie (opcjonalnie)"
          hint="Oddziel przecinkami, np. plecy, biceps"
          value={muscles}
          onChangeText={setMuscles}
          placeholder="plecy, biceps"
        />
        <FormField
          label="Sprzęt (opcjonalnie)"
          hint="Oddziel przecinkami, np. hantle, ławka"
          value={equipment}
          onChangeText={setEquipment}
          placeholder="hantle, ławka"
        />
        {!isEdit && draft ? (
          <Text className="text-label text-text-muted">
            Po zapisaniu ćwiczenie trafi na listę własnych i od razu na koniec edytowanego planu.
          </Text>
        ) : null}
      </View>

      <View className="mt-6 gap-2">
        <Button
          label={isEdit ? 'Zapisz zmiany' : draft ? 'Zapisz i dodaj do planu' : 'Zapisz ćwiczenie'}
          loading={isSaving}
          onPress={() => void onSubmit()}
        />
        {isEdit && existing ? (
          <Button
            label="Usuń ćwiczenie"
            variant="danger"
            icon="trash"
            disabled={isSaving}
            onPress={() => void onDelete()}
          />
        ) : null}
        <Button label="Anuluj" variant="ghost" onPress={() => router.back()} disabled={isSaving} />
      </View>
    </ScreenContainer>
  );
}
