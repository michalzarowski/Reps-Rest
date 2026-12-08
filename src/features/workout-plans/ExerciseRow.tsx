import { Pressable, Text, View } from 'react-native';

import { Badge, Icon, IconButton } from '@/components';
import { useTheme } from '@/context';
import type { Exercise } from '@/types';
import { describeExercise } from '@/utils/exercises';

interface ExerciseRowProps {
  exercise: Exercise;
  /** How many times the exercise is already in the edited plan. */
  inPlanCount: number;
  onAdd: () => void;
  onEdit?: () => void;
}

/** Catalogue row: tap adds the exercise to the edited plan. */
export function ExerciseRow({ exercise, inPlanCount, onAdd, onEdit }: ExerciseRowProps) {
  const { colors } = useTheme();
  const description = describeExercise(exercise);
  return (
    <View className="min-h-[56px] flex-row items-center gap-2 pl-4 pr-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dodaj do planu: ${exercise.name}`}
        accessibilityHint={inPlanCount > 0 ? `Już w planie: ${inPlanCount}` : undefined}
        onPress={onAdd}
        className="flex-1 flex-row items-center gap-3 py-3 active:opacity-60"
      >
        <View className="flex-1">
          <Text className="text-body font-semibold text-text-primary">{exercise.name}</Text>
          {description ? (
            <Text className="mt-0.5 text-label text-text-secondary" numberOfLines={1}>
              {description}
            </Text>
          ) : null}
          {exercise.isCustom || inPlanCount > 0 ? (
            <View className="mt-1.5 flex-row gap-2">
              {exercise.isCustom ? <Badge label="Własne" tone="lilac" /> : null}
              {inPlanCount > 0 ? (
                <Badge
                  label={inPlanCount > 1 ? `W planie ×${inPlanCount}` : 'W planie'}
                  tone="success"
                />
              ) : null}
            </View>
          ) : null}
        </View>
        <View className="h-9 w-9 items-center justify-center rounded-full bg-accent/15">
          <Icon name="plus" size="sm" color={colors.accent} />
        </View>
      </Pressable>
      {onEdit ? (
        <IconButton
          icon="pencil"
          variant="plain"
          accessibilityLabel={`Edytuj ćwiczenie ${exercise.name}`}
          onPress={onEdit}
        />
      ) : null}
    </View>
  );
}
