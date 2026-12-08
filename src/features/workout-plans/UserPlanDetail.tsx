import { Stack, router } from 'expo-router';
import { Text, View } from 'react-native';

import { AppCard, Badge, Button, ScreenContainer, SectionHeader, StatCard } from '@/components';
import type { WorkoutPlan } from '@/types';
import { describeExercise } from '@/utils/exercises';
import { formatDisplayDate } from '@/utils/records';
import {
  exerciseCountLabel,
  formatReps,
  formatRest,
  seriesCountLabel,
  totalSets,
} from '@/utils/workoutPlans';

/** Read-only view of a saved plan — works offline (exercise snapshots are stored). */
export function UserPlanDetail({ plan }: { plan: WorkoutPlan }) {
  const sets = totalSets(plan);
  return (
    <ScreenContainer>
      <Stack.Screen options={{ title: 'Twój plan' }} />

      <View className="mb-5">
        <Text className="text-display text-text-primary">{plan.name}</Text>
        {plan.notes ? (
          <Text className="mt-2 text-body text-text-secondary">{plan.notes}</Text>
        ) : null}
        <Text className="mt-2 text-label text-text-muted">
          Zaktualizowano {formatDisplayDate(plan.updatedAt.slice(0, 10))}
        </Text>
      </View>

      <View className="mb-6 flex-row gap-3">
        <View className="flex-1">
          <StatCard label="Ćwiczenia" value={String(plan.items.length)} />
        </View>
        <View className="flex-1">
          <StatCard label="Serie łącznie" value={String(sets)} />
        </View>
      </View>

      <SectionHeader
        title="Ćwiczenia"
        subtitle={`${exerciseCountLabel(plan.items.length)} · ${seriesCountLabel(sets)}`}
      />
      <View className="mb-8 gap-2">
        {plan.items.map((item, index) => {
          const description = describeExercise(item.exercise);
          return (
            <AppCard key={item.id}>
              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-accent/15">
                  <Text className="text-label font-semibold text-accent">{index + 1}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-card-title text-text-primary">{item.exercise.name}</Text>
                  {description ? (
                    <Text className="mt-0.5 text-label text-text-secondary">{description}</Text>
                  ) : null}
                  <View className="mt-2.5 flex-row flex-wrap gap-2">
                    <Badge label={`${item.sets} × ${formatReps(item)}`} tone="accent" />
                    <Badge
                      label={
                        item.restSeconds === 0
                          ? 'Bez przerwy'
                          : `Przerwa ${formatRest(item.restSeconds)}`
                      }
                      tone="neutral"
                    />
                    {item.exercise.isCustom ? <Badge label="Własne" tone="lilac" /> : null}
                  </View>
                  {item.notes ? (
                    <Text className="mt-2 text-label text-text-secondary">{item.notes}</Text>
                  ) : null}
                </View>
              </View>
            </AppCard>
          );
        })}
      </View>

      <Button
        label="Edytuj plan"
        icon="pencil"
        onPress={() => router.push({ pathname: '/plans/editor', params: { id: plan.id } })}
      />
    </ScreenContainer>
  );
}
