import { Stack, router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  AppCard,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Icon,
  ListDivider,
  LoadingState,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
} from '@/components';
import { useTheme, useWorkoutPlans } from '@/context';
import type { Exercise } from '@/types';
import {
  EXERCISE_CATEGORIES,
  describeCatalogError,
  filterExercises,
  mergeExercisePages,
  sortExercisesByName,
} from '@/utils/exercises';
import { exerciseCountLabel, exercisesFromPlans, PLAN_MAX_ITEMS } from '@/utils/workoutPlans';

import { ExerciseRow } from './ExerciseRow';
import { FilterChips } from './FilterChips';
import { useExerciseCatalog } from './useExerciseCatalog';

type Source = 'wger' | 'local';

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'Wszystkie' },
  ...EXERCISE_CATEGORIES.map((c) => ({ value: c.key, label: c.label })),
] as const;

type CategoryValue = (typeof CATEGORY_OPTIONS)[number]['value'];

/**
 * Picks exercises for the plan open in the editor: wger catalogue (paged,
 * filtered by category) or local ones (custom + used in saved plans), which
 * also work offline.
 */
export function ExerciseCatalogScreen() {
  const { colors } = useTheme();
  const { draft, plans, customExercises, addExerciseToPlanDraft } = useWorkoutPlans();
  const [source, setSource] = useState<Source>('wger');
  const [category, setCategory] = useState<CategoryValue>('all');
  const [query, setQuery] = useState('');

  const categoryMeta = EXERCISE_CATEGORIES.find((c) => c.key === category) ?? null;
  const catalog = useExerciseCatalog(categoryMeta?.wgerId ?? null, source === 'wger');

  const localExercises = useMemo(() => {
    const all = sortExercisesByName(
      mergeExercisePages(customExercises, exercisesFromPlans(plans)),
    );
    return categoryMeta ? all.filter((e) => e.category === categoryMeta.label) : all;
  }, [categoryMeta, customExercises, plans]);

  const countInPlan = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of draft?.items ?? []) {
      counts.set(item.exerciseId, (counts.get(item.exerciseId) ?? 0) + 1);
    }
    return counts;
  }, [draft?.items]);

  if (!draft) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="info"
          title="Brak otwartego planu"
          description="Katalog ćwiczeń otwiera się z edytora planu."
          actionLabel="Przejdź do planów"
          onActionPress={() => router.replace('/plans')}
        />
      </ScreenContainer>
    );
  }

  const planFull = draft.items.length >= PLAN_MAX_ITEMS;
  const onAdd = (exercise: Exercise) => {
    if (planFull) return;
    addExerciseToPlanDraft(exercise);
  };

  const visibleWger = filterExercises(catalog.exercises, query);
  const visibleLocal = filterExercises(localExercises, query);
  const catalogError = catalog.errorKind ? describeCatalogError(catalog.errorKind) : null;

  const renderList = (list: Exercise[], editable: boolean) => (
    <AppCard padding="none" className="overflow-hidden">
      {list.map((exercise, index) => (
        <Fragment key={exercise.id}>
          {index > 0 ? <ListDivider /> : null}
          <ExerciseRow
            exercise={exercise}
            inPlanCount={countInPlan.get(exercise.id) ?? 0}
            onAdd={() => onAdd(exercise)}
            onEdit={
              editable && exercise.isCustom && customExercises.some((c) => c.id === exercise.id)
                ? () =>
                    router.push({ pathname: '/plans/custom-exercise', params: { id: exercise.id } })
                : undefined
            }
          />
        </Fragment>
      ))}
    </AppCard>
  );

  return (
    <ScreenContainer>
      <Stack.Screen
        options={{
          title: 'Dodaj ćwiczenia',
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gotowe, wróć do planu"
              onPress={() => router.back()}
              hitSlop={12}
              className="min-h-[44px] justify-center px-1 active:opacity-60"
            >
              <Text className="text-body font-semibold text-accent">Gotowe</Text>
            </Pressable>
          ),
        }}
      />

      <AppCard variant="outline" className="mb-4">
        <View className="flex-row items-center gap-3">
          <Icon name="clipboardList" size="sm" color={colors.accent} />
          <Text className="flex-1 text-label text-text-secondary">
            {draft.name.trim() || 'Nowy plan'}: {exerciseCountLabel(draft.items.length)}.
            {planFull
              ? ` Osiągnięto limit ${PLAN_MAX_ITEMS} ćwiczeń.`
              : ' Dotknij ćwiczenia, aby dodać je na końcu planu.'}
          </Text>
        </View>
      </AppCard>

      <View className="mb-4">
        <SegmentedControl
          accessibilityLabel="Źródło ćwiczeń"
          options={[
            { value: 'wger', label: 'Katalog wger' },
            { value: 'local', label: `Lokalne (${localExercises.length})` },
          ]}
          value={source}
          onChange={setSource}
        />
      </View>

      <View className="mb-3">
        <FormField
          label="Szukaj"
          value={query}
          onChangeText={setQuery}
          placeholder="Nazwa, mięsień lub sprzęt"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          trailing={<Icon name="search" size="sm" color={colors.textMuted} />}
        />
      </View>

      <View className="mb-5">
        <FilterChips
          accessibilityLabel="Kategoria"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
        />
      </View>

      <View className="mb-5">
        <Button
          label="Dodaj własne ćwiczenie"
          variant="secondary"
          icon="plus"
          onPress={() => router.push('/plans/custom-exercise')}
        />
      </View>

      {source === 'wger' ? (
        <>
          {catalog.status === 'loading' || catalog.status === 'idle' ? (
            <LoadingState label="Wczytywanie katalogu wger…" />
          ) : null}

          {catalog.status === 'error' && catalogError ? (
            <View className="gap-3">
              <ErrorState
                message={catalogError.title}
                details={[catalogError.message]}
                actionLabel="Spróbuj ponownie"
                onActionPress={() => void catalog.retry()}
              />
              {localExercises.length > 0 ? (
                <Button
                  label="Pokaż ćwiczenia lokalne"
                  variant="ghost"
                  icon={catalogError.offline ? 'wifiOff' : undefined}
                  onPress={() => setSource('local')}
                />
              ) : null}
            </View>
          ) : null}

          {catalog.status === 'ready' ? (
            <>
              <SectionHeader
                title="Katalog wger"
                subtitle={
                  query.trim()
                    ? `Wyniki w ${catalog.exercises.length} wczytanych z ${catalog.total}`
                    : `Wczytano ${catalog.exercises.length} z ${catalog.total}`
                }
              />
              {visibleWger.length > 0 ? (
                renderList(visibleWger, false)
              ) : (
                <EmptyState
                  icon="search"
                  title="Brak wyników"
                  description={
                    catalog.exercises.length === 0
                      ? 'Katalog nie zwrócił ćwiczeń dla tej kategorii.'
                      : catalog.hasMore
                        ? 'Nie ma pasujących ćwiczeń wśród wczytanych. Wczytaj więcej albo dodaj własne ćwiczenie.'
                        : 'Nie ma pasujących ćwiczeń. Zmień wyszukiwanie albo dodaj własne ćwiczenie.'
                  }
                />
              )}
              {catalog.loadMoreErrorKind ? (
                <View className="mt-3">
                  <ErrorState message={describeCatalogError(catalog.loadMoreErrorKind).title} />
                </View>
              ) : null}
              {catalog.hasMore ? (
                <View className="mt-3">
                  <Button
                    label={catalog.loadMoreErrorKind ? 'Spróbuj wczytać ponownie' : 'Wczytaj więcej'}
                    variant="secondary"
                    loading={catalog.isLoadingMore}
                    onPress={() => void catalog.loadMore()}
                  />
                </View>
              ) : null}
              <Text className="mt-4 text-label text-text-muted">
                Dane ćwiczeń: wger.de (licencja CC-BY-SA). Nazwy pochodzą z wersji angielskiej
                katalogu.
              </Text>
            </>
          ) : null}
        </>
      ) : (
        <>
          <SectionHeader
            title="Ćwiczenia lokalne"
            subtitle="Własne oraz użyte w zapisanych planach — dostępne bez internetu."
          />
          {visibleLocal.length > 0 ? (
            renderList(visibleLocal, true)
          ) : (
            <EmptyState
              icon="dumbbell"
              title={localExercises.length === 0 ? 'Brak ćwiczeń lokalnych' : 'Brak wyników'}
              description={
                localExercises.length === 0
                  ? 'Dodaj własne ćwiczenie albo zapisz plan z ćwiczeniami z katalogu — pojawią się tutaj.'
                  : 'Nie ma pasujących ćwiczeń. Zmień wyszukiwanie lub kategorię.'
              }
            />
          )}
        </>
      )}
    </ScreenContainer>
  );
}
