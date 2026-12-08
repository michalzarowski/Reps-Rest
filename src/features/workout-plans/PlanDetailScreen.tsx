import { router, useLocalSearchParams } from 'expo-router';
import { Fragment } from 'react';
import { Text, View } from 'react-native';

import {
  AppCard,
  Badge,
  EmptyState,
  Icon,
  ListDivider,
  LoadingState,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useTheme, useWorkoutPlans } from '@/context';
import { demoPlans } from '@/mocks/demo';

import { UserPlanDetail } from './UserPlanDetail';

/** `/plans/[id]`: the user's saved plan, otherwise an example program. */
export function PlanDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { getPlan, hasLoaded } = useWorkoutPlans();
  const userPlan = id ? getPlan(id) : undefined;
  const isExample = demoPlans.some((item) => item.id === id);

  if (userPlan) return <UserPlanDetail plan={userPlan} />;
  if (!hasLoaded && !isExample) {
    return (
      <ScreenContainer>
        <LoadingState label="Wczytywanie planu…" />
      </ScreenContainer>
    );
  }
  return <ExamplePlanDetail id={id} />;
}

function ExamplePlanDetail({ id }: { id: string | undefined }) {
  const { colors } = useTheme();
  const plan = demoPlans.find((item) => item.id === id);

  if (!plan) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="info"
          title="Nie znaleziono planu"
          description="Ten plan mógł zostać usunięty albo nie istnieje."
          actionLabel="Wróć do planów"
          onActionPress={() => router.replace('/plans')}
        />
      </ScreenContainer>
    );
  }

  const facts = [
    { icon: 'calendar' as const, label: 'Częstotliwość', value: plan.frequency },
    { icon: 'timer' as const, label: 'Czas sesji', value: plan.duration },
    { icon: 'trendingUp' as const, label: 'Poziom', value: plan.level },
  ];

  return (
    <ScreenContainer title={plan.name} subtitle="Przykładowy program">
      <View className="mb-6 flex-row flex-wrap gap-2">
        {plan.tags.map((tag) => (
          <Badge key={tag} label={tag} tone={tag === 'Siła' ? 'lilac' : 'accent'} />
        ))}
      </View>

      <AppCard padding="none" className="mb-8 overflow-hidden">
        {facts.map((fact, index) => (
          <Fragment key={fact.label}>
            {index > 0 ? <ListDivider /> : null}
            <View className="min-h-[52px] flex-row items-center gap-3 px-4 py-3">
              <Icon name={fact.icon} size="sm" color={colors.textSecondary} />
              <Text className="flex-1 text-body text-text-secondary">{fact.label}</Text>
              <Text className="text-body font-semibold text-text-primary">{fact.value}</Text>
            </View>
          </Fragment>
        ))}
      </AppCard>

      <SectionHeader title="Układ tygodnia" />
      <View className="mb-8 gap-2">
        {plan.days.map((slot) => (
          <AppCard key={`${slot.day}-${slot.label}`} padding="sm">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-12 items-center justify-center rounded-sm bg-accent/10">
                <Text className="text-label font-semibold text-accent">{slot.day}</Text>
              </View>
              <Text className="flex-1 text-card-title text-text-primary">{slot.label}</Text>
            </View>
          </AppCard>
        ))}
      </View>

      <EmptyState
        icon="info"
        title="To przykładowy układ"
        description="Programy przykładowe pokazują tylko podział tygodnia. Własny plan z ćwiczeniami, seriami i przerwami utworzysz w kreatorze."
        actionLabel="Utwórz własny plan"
        onActionPress={() => router.push('/plans/editor')}
      />
    </ScreenContainer>
  );
}
