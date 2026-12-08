import { router } from "expo-router";
import { Text, View } from "react-native";

import { Button, contentGlow, GlassSurface, Icon } from "@/components";
import { useTheme } from "@/context";
import type { WorkoutPlan } from "@/types";
import { exerciseCountLabel } from "@/utils/workoutPlans";

interface PlanCardProps {
  /** Most recently updated saved plan, or null when there is none. */
  plan: WorkoutPlan | null;
}

/**
 * Pozioma szklana karta hero: etykieta, tytuł, meta i jedno CTA. Po prawej
 * świecąca ikona konturowa zamiast zdjęcia (brak grafik treningowych w assetach).
 */
export function PlanCard({ plan }: PlanCardProps) {
  const { colors, glass } = useTheme();

  return (
    <GlassSurface intensity="strong" glow>
      <View
        pointerEvents="none"
        className="absolute -right-3 top-1/2 -mt-12 opacity-30"
        style={contentGlow(glass.glow, 16, 1)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Icon name="dumbbell" size={96} color={colors.accent} />
      </View>

      <View className="p-5 pr-24">
        <Text className="text-label font-semibold uppercase tracking-wider text-accent">
          {plan ? "Twój plan" : "Plan treningowy"}
        </Text>
        {plan ? (
          <>
            <Text
              className="mt-1 text-title text-text-primary"
              numberOfLines={2}
            >
              {plan.name}
            </Text>
            <Text className="mt-1 text-body text-text-secondary">
              {exerciseCountLabel(plan.items.length)}
            </Text>
          </>
        ) : (
          <>
            <Text className="mt-1 text-title text-text-primary">
              Nie masz jeszcze planu
            </Text>
            <Text className="mt-1 text-body text-text-secondary">
              Utwórz plan z ćwiczeniami z katalogu wger albo własnymi.
            </Text>
          </>
        )}
        <View className="mt-4">
          <Button
            label={plan ? "Zobacz plan" : "Utwórz plan"}
            size="sm"
            fullWidth={false}
            onPress={() =>
              plan
                ? router.push({
                    pathname: "/plans/[id]",
                    params: { id: plan.id },
                  })
                : router.push("/plans/editor")
            }
          />
        </View>
      </View>
    </GlassSurface>
  );
}
