import { Pressable, Text, View } from 'react-native';

interface FilterChipsProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

/** Wrapping row of pill filters (single choice). */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: FilterChipsProps<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      className="flex-row flex-wrap gap-2"
    >
      {options.map((item) => {
        const active = item.value === value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, checked: active }}
            onPress={() => onChange(item.value)}
            className={`min-h-[36px] justify-center rounded-full border px-4 ${
              active ? 'border-accent bg-accent' : 'border-border bg-surface active:opacity-70'
            }`}
          >
            <Text
              className={`text-label font-semibold ${
                active ? 'text-on-accent' : 'text-text-secondary'
              }`}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
