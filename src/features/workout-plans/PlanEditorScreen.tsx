import { Stack, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  AppCard,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  IconButton,
  LoadingState,
  ScreenContainer,
  SectionHeader,
  confirmAction,
  showMessage,
} from '@/components';
import { useWorkoutPlans } from '@/context';
import type { WorkoutPlanDraft } from '@/types';
import { describeExercise } from '@/utils/exercises';
import {
  PLAN_MAX_ITEMS,
  PLAN_NAME_MAX,
  exerciseCountLabel,
  formatPlanItemSummary,
  isDraftDirty,
  validatePlanDraft,
} from '@/utils/workoutPlans';

/** Create a plan or edit an existing one (`?id=`). */
export function PlanEditorScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const planId = (Array.isArray(params.id) ? params.id[0] : params.id) || null;
  const isEdit = Boolean(planId);
  const navigation = useNavigation();

  const {
    plans,
    hasLoaded,
    isSaving,
    error,
    clearError,
    draft,
    startDraft,
    setDraftFields,
    moveDraftItemBy,
    removeDraftItemById,
    discardDraft,
    saveDraft,
    deletePlan,
  } = useWorkoutPlans();

  const [errors, setErrors] = useState<string[]>([]);
  const originalRef = useRef<WorkoutPlanDraft | null>(null);
  const allowLeaveRef = useRef(false);
  const missingPlan = isEdit && hasLoaded && !plans.some((p) => p.id === planId);

  // Open a fresh draft once (for edits: after saved plans are loaded).
  useEffect(() => {
    if (originalRef.current || (isEdit && !hasLoaded) || missingPlan) return;
    originalRef.current = startDraft(planId);
  }, [hasLoaded, isEdit, missingPlan, planId, startDraft]);

  // Drop the draft when the editor closes.
  useEffect(() => () => discardDraft(), [discardDraft]);

  // Ask before leaving with unsaved changes (header back, gesture, hardware back).
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event) => {
      const current = draftRef.current;
      const original = originalRef.current;
      if (allowLeaveRef.current || !current || !original || !isDraftDirty(current, original)) {
        return;
      }
      event.preventDefault();
      void confirmAction({
        title: 'Odrzucić zmiany?',
        message: 'Plan ma niezapisane zmiany. Czy na pewno chcesz wyjść?',
        confirmLabel: 'Odrzuć',
        cancelLabel: 'Zostań',
        destructive: true,
      }).then((confirmed) => {
        if (confirmed) {
          allowLeaveRef.current = true;
          navigation.dispatch(event.data.action);
        }
      });
    });
    return unsubscribe;
  }, [navigation]);

  if (missingPlan) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="info"
          title="Nie znaleziono planu"
          description="Ten plan mógł zostać usunięty."
          actionLabel="Wróć do planów"
          onActionPress={() => router.replace('/plans')}
        />
      </ScreenContainer>
    );
  }

  if (!draft) {
    return (
      <ScreenContainer>
        <LoadingState label="Wczytywanie planu…" />
      </ScreenContainer>
    );
  }

  const onSave = async () => {
    if (isSaving) return;
    clearError();
    const validation = validatePlanDraft(draft, plans);
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
    setErrors([]);
    try {
      const saved = await saveDraft();
      allowLeaveRef.current = true;
      if (isEdit) {
        router.back();
      } else {
        router.replace({ pathname: '/plans/[id]', params: { id: saved.id } });
      }
    } catch {
      showMessage(
        'Zapis nieudany',
        'Plan nie został trwale zapisany. Sprawdź pamięć urządzenia i spróbuj ponownie.',
      );
    }
  };

  const onDelete = async () => {
    if (!planId) return;
    const confirmed = await confirmAction({
      title: 'Usuń plan',
      message: `Usunąć plan „${draft.name || 'bez nazwy'}”? Tej operacji nie można cofnąć.`,
      confirmLabel: 'Usuń',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      allowLeaveRef.current = true;
      await deletePlan(planId);
      router.dismissTo('/plans');
    } catch {
      allowLeaveRef.current = false;
      showMessage('Błąd', 'Nie udało się usunąć planu.');
    }
  };

  const canAdd = draft.items.length < PLAN_MAX_ITEMS;

  return (
    <ScreenContainer>
      <Stack.Screen options={{ title: isEdit ? 'Edytuj plan' : 'Nowy plan' }} />

      {error ? (
        <View className="mb-4">
          <ErrorState message={error} />
        </View>
      ) : null}
      {errors.length > 0 ? (
        <View className="mb-4">
          <ErrorState message="Nie można jeszcze zapisać planu" details={errors} />
        </View>
      ) : null}

      <View className="mb-8 gap-4">
        <FormField
          label="Nazwa planu"
          value={draft.name}
          onChangeText={(name) => setDraftFields({ name })}
          placeholder="np. Góra A, Full body"
          maxLength={PLAN_NAME_MAX + 10}
          autoFocus={!isEdit}
        />
        <FormField
          label="Opis (opcjonalnie)"
          value={draft.notes}
          onChangeText={(notes) => setDraftFields({ notes })}
          placeholder="np. poniedziałek i czwartek, rozgrzewka 10 min"
          multiline
          maxLength={300}
        />
      </View>

      <SectionHeader
        title="Ćwiczenia"
        subtitle={
          draft.items.length > 0
            ? `${exerciseCountLabel(draft.items.length)} · kolejność zmieniasz strzałkami`
            : undefined
        }
      />

      {draft.items.length === 0 ? (
        <EmptyState
          icon="dumbbell"
          title="Plan nie ma jeszcze ćwiczeń"
          description="Dodaj ćwiczenia z katalogu wger albo własne. Serie, powtórzenia i przerwę ustawisz po dodaniu."
        />
      ) : (
        <View className="gap-2">
          {draft.items.map((item, index) => {
            const description = describeExercise(item.exercise);
            return (
              <AppCard key={item.id} padding="none">
                <View className="flex-row items-center gap-1 py-1 pr-1">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${index + 1}. ${item.exercise.name}, ${formatPlanItemSummary(item)}`}
                    accessibilityHint="Edytuj serie, powtórzenia i przerwę"
                    onPress={() =>
                      router.push({ pathname: '/plans/item', params: { itemId: item.id } })
                    }
                    className="min-h-[64px] flex-1 flex-row items-center gap-3 py-2 pl-4 active:opacity-60"
                  >
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-accent/15">
                      <Text className="text-label font-semibold text-accent">{index + 1}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-body font-semibold text-text-primary">
                        {item.exercise.name}
                      </Text>
                      <Text className="mt-0.5 text-label text-text-secondary">
                        {formatPlanItemSummary(item)}
                      </Text>
                      {item.notes ? (
                        <Text className="mt-0.5 text-label text-text-muted" numberOfLines={1}>
                          {item.notes}
                        </Text>
                      ) : description ? (
                        <Text className="mt-0.5 text-label text-text-muted" numberOfLines={1}>
                          {description}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                  <View>
                    <IconButton
                      icon="chevronUp"
                      variant="plain"
                      accessibilityLabel={`Przesuń wyżej: ${item.exercise.name}`}
                      disabled={index === 0}
                      onPress={() => moveDraftItemBy(item.id, -1)}
                    />
                    <IconButton
                      icon="chevronDown"
                      variant="plain"
                      accessibilityLabel={`Przesuń niżej: ${item.exercise.name}`}
                      disabled={index === draft.items.length - 1}
                      onPress={() => moveDraftItemBy(item.id, 1)}
                    />
                  </View>
                  <IconButton
                    icon="close"
                    variant="plain"
                    accessibilityLabel={`Usuń z planu: ${item.exercise.name}`}
                    onPress={() => removeDraftItemById(item.id)}
                  />
                </View>
              </AppCard>
            );
          })}
        </View>
      )}

      <View className="mt-3">
        <Button
          label={canAdd ? 'Dodaj ćwiczenie' : `Limit ${PLAN_MAX_ITEMS} ćwiczeń`}
          variant="secondary"
          icon="plus"
          disabled={!canAdd}
          onPress={() => router.push('/plans/catalog')}
        />
      </View>

      <View className="mt-8 gap-2">
        <Button
          label={isEdit ? 'Zapisz zmiany' : 'Zapisz plan'}
          icon="check"
          loading={isSaving}
          onPress={() => void onSave()}
        />
        {isEdit ? (
          <Button
            label="Usuń plan"
            variant="danger"
            icon="trash"
            disabled={isSaving}
            onPress={() => void onDelete()}
          />
        ) : null}
        <Button label="Anuluj" variant="ghost" disabled={isSaving} onPress={() => router.back()} />
      </View>
    </ScreenContainer>
  );
}
