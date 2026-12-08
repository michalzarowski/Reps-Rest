import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  AppCard,
  Badge,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  LoadingState,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useTheme, useWorkoutPlans } from '@/context';
import { demoPlanCategories, demoPlans, type DemoPlanCategory } from '@/mocks/demo';
import { formatDisplayDate } from '@/utils/records';
import { exerciseCountLabel, seriesCountLabel, totalSets } from '@/utils/workoutPlans';

export function WorkoutPlansScreen() {
  const { colors } = useTheme();
  const { plans, isLoading, hasLoaded, error, reload } = useWorkoutPlans();
  const [category, setCategory] = useState<DemoPlanCategory>('Wszystkie');

  const filtered =
    category === 'Wszystkie'
      ? demoPlans
      : demoPlans.filter((plan) => plan.category === category);

  const openEditor = () => router.push('/plans/editor');

  return (
    <ScreenContainer
      title="Plany"
      subtitle="Twoje plany treningowe i przykładowe programy."
      headerRight={
        <IconButton icon="plus" variant="accent" accessibilityLabel="Nowy plan" onPress={openEditor} />
      }
    >
      <SectionHeader
        title="Moje plany"
        subtitle={plans.length > 0 ? `Zapisane na urządzeniu: ${plans.length}` : undefined}
        actionLabel={plans.length > 0 ? 'Nowy plan' : undefined}
        onActionPress={plans.length > 0 ? openEditor : undefined}
      />

      {error ? (
        <View className="mb-3">
          <ErrorState
            message={error}
            actionLabel="Spróbuj ponownie"
            onActionPress={() => void reload()}
          />
        </View>
      ) : null}

      {isLoading && !hasLoaded ? (
        <LoadingState label="Wczytywanie planów…" />
      ) : plans.length === 0 ? (
        error ? null : (
          <EmptyState
            icon="clipboardList"
            title="Nie masz jeszcze planu"
            description="Utwórz plan i dodaj ćwiczenia z katalogu wger albo własne. Zapisany plan działa także bez internetu."
            actionLabel="Utwórz plan"
            onActionPress={openEditor}
          />
        )
      ) : (
        <View className="gap-3">
          {plans.map((plan, index) => (
            <AppCard
              key={plan.id}
              glow={index === 0}
              onPress={() => router.push({ pathname: '/plans/[id]', params: { id: plan.id } })}
              accessibilityLabel={`${plan.name}, ${exerciseCountLabel(plan.items.length)}`}
            >
              <View className="flex-row items-center gap-3">
                <View className="flex-1">
                  <Text className="text-card-title text-text-primary">{plan.name}</Text>
                  <Text className="mt-0.5 text-label text-text-secondary">
                    {exerciseCountLabel(plan.items.length)} · {seriesCountLabel(totalSets(plan))}
                  </Text>
                  <Text className="mt-1 text-label text-text-muted">
                    Zmieniono {formatDisplayDate(plan.updatedAt.slice(0, 10))}
                  </Text>
                </View>
                <Icon name="chevronRight" size="sm" color={colors.textMuted} />
              </View>
            </AppCard>
          ))}
        </View>
      )}

      <View className="mt-10">
        <SectionHeader
          title="Przykładowe programy"
          subtitle="Inspiracja do podziału tygodnia — to nie są Twoje dane."
        />
      </View>

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Filtr kategorii"
        className="mb-5 flex-row flex-wrap gap-2"
      >
        {demoPlanCategories.map((item) => {
          const active = item === category;
          return (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ selected: active, checked: active }}
              onPress={() => setCategory(item)}
              className={`min-h-[36px] justify-center rounded-full border px-4 ${
                active ? 'border-accent bg-accent' : 'border-border bg-surface active:opacity-70'
              }`}
            >
              <Text
                className={`text-label font-semibold ${
                  active ? 'text-on-accent' : 'text-text-secondary'
                }`}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-3">
        {filtered.map((plan) => (
          <AppCard
            key={plan.id}
            onPress={() => router.push({ pathname: '/plans/[id]', params: { id: plan.id } })}
            accessibilityLabel={`${plan.name}, ${plan.frequency}`}
          >
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-card-title text-text-primary">{plan.name}</Text>
                <Text className="mt-0.5 text-label text-text-secondary">
                  {plan.frequency} · {plan.duration}
                </Text>
                <View className="mt-2.5">
                  <Badge label={plan.level} tone="neutral" />
                </View>
              </View>
              <Icon name="chevronRight" size="sm" color={colors.textMuted} />
            </View>
          </AppCard>
        ))}
      </View>
    </ScreenContainer>
  );
}
