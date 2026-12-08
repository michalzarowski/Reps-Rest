import type { WgerExerciseInfo } from '@/services/api/types';
import type { CustomExerciseDraft, Exercise } from '@/types';

/** wger language id for English — the most complete translation set. */
export const WGER_LANGUAGE_EN = 2;

export const EXERCISE_NAME_MAX = 60;

/**
 * Exercise categories offered by wger (stable ids in the public catalogue)
 * with Polish labels. Also used as the category list for custom exercises.
 */
export const EXERCISE_CATEGORIES = [
  { wgerId: 10, key: 'abs', label: 'Brzuch' },
  { wgerId: 8, key: 'arms', label: 'Ramiona' },
  { wgerId: 12, key: 'back', label: 'Plecy' },
  { wgerId: 14, key: 'calves', label: 'Łydki' },
  { wgerId: 15, key: 'cardio', label: 'Cardio' },
  { wgerId: 11, key: 'chest', label: 'Klatka' },
  { wgerId: 9, key: 'legs', label: 'Nogi' },
  { wgerId: 13, key: 'shoulders', label: 'Barki' },
] as const;

export type ExerciseCategoryKey = (typeof EXERCISE_CATEGORIES)[number]['key'];

const CATEGORY_BY_EN: Record<string, string> = {
  abs: 'Brzuch',
  arms: 'Ramiona',
  back: 'Plecy',
  calves: 'Łydki',
  cardio: 'Cardio',
  chest: 'Klatka',
  legs: 'Nogi',
  shoulders: 'Barki',
};

const EQUIPMENT_BY_EN: Record<string, string> = {
  barbell: 'Sztanga',
  'sz-bar': 'Gryf łamany',
  dumbbell: 'Hantle',
  'gym mat': 'Mata',
  'swiss ball': 'Piłka gimnastyczna',
  'pull-up bar': 'Drążek',
  'none (bodyweight exercise)': 'Masa ciała',
  bench: 'Ławka',
  'incline bench': 'Ławka skośna',
  kettlebell: 'Kettlebell',
  'resistance band': 'Guma oporowa',
};

const MUSCLE_BY_EN: Record<string, string> = {
  biceps: 'Biceps',
  triceps: 'Triceps',
  shoulders: 'Barki',
  chest: 'Klatka',
  abs: 'Brzuch',
  obliques: 'Mięśnie skośne',
  lats: 'Najszerszy grzbietu',
  trapezius: 'Czworoboczny',
  quads: 'Czworogłowe',
  hamstrings: 'Dwugłowe uda',
  glutes: 'Pośladki',
  calves: 'Łydki',
  'lower back': 'Prostowniki grzbietu',
  forearms: 'Przedramiona',
};

function translate(map: Record<string, string>, raw: string): string {
  return map[raw.trim().toLowerCase()] ?? raw.trim();
}

function namedValue(value: unknown, preferEnglish: boolean): string | null {
  if (value == null || typeof value !== 'object') return null;
  const record = value as { name?: unknown; name_en?: unknown };
  const en = typeof record.name_en === 'string' ? record.name_en.trim() : '';
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (preferEnglish && en) return en;
  return name || en || null;
}

function uniqueNonEmpty(values: (string | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/** Strip HTML tags / collapse whitespace (wger names occasionally contain them). */
function cleanText(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Picks the exercise name: preferred language → English → any translation → legacy `name`. */
export function pickWgerName(
  raw: Pick<WgerExerciseInfo, 'translations' | 'name'>,
  preferredLanguage = WGER_LANGUAGE_EN,
): string | null {
  const translations = Array.isArray(raw.translations) ? raw.translations : [];
  const named = translations.filter(
    (t) => t && typeof t.name === 'string' && cleanText(t.name).length > 0,
  );
  const preferred =
    named.find((t) => t.language === preferredLanguage) ??
    named.find((t) => t.language === WGER_LANGUAGE_EN) ??
    named[0];
  if (preferred?.name) return cleanText(preferred.name);
  if (typeof raw.name === 'string' && cleanText(raw.name)) return cleanText(raw.name);
  return null;
}

/**
 * Normalizes one wger `/exerciseinfo/` result into the domain `Exercise`.
 * Returns `null` when the entry has no usable id or name (skipped in the UI).
 * Lists only contain values that the API actually provided as objects —
 * bare numeric ids are dropped instead of shown as numbers.
 */
export function normalizeWgerExercise(raw: unknown): Exercise | null {
  if (raw == null || typeof raw !== 'object') return null;
  const info = raw as WgerExerciseInfo;
  if (typeof info.id !== 'number' || !Number.isFinite(info.id)) return null;

  const name = pickWgerName(info);
  if (!name) return null;

  const categoryRaw = namedValue(info.category, false);
  const muscles = [
    ...(Array.isArray(info.muscles) ? info.muscles : []),
    ...(Array.isArray(info.muscles_secondary) ? info.muscles_secondary : []),
  ];
  const equipment = Array.isArray(info.equipment) ? info.equipment : [];

  return {
    id: `wger:${info.id}`,
    name: name.slice(0, 120),
    category: categoryRaw ? translate(CATEGORY_BY_EN, categoryRaw) : null,
    muscleGroups: uniqueNonEmpty(
      muscles.map((m) => {
        const value = namedValue(m, true);
        return value ? translate(MUSCLE_BY_EN, value) : null;
      }),
    ),
    equipment: uniqueNonEmpty(
      equipment.map((e) => {
        const value = namedValue(e, false);
        return value ? translate(EQUIPMENT_BY_EN, value) : null;
      }),
    ),
    source: 'wger',
    isCustom: false,
    wgerId: info.id,
  };
}

/** Normalizes a list, dropping unusable and duplicate entries. */
export function normalizeWgerExercises(results: unknown): Exercise[] {
  if (!Array.isArray(results)) return [];
  const seen = new Set<string>();
  const out: Exercise[] = [];
  for (const item of results) {
    const exercise = normalizeWgerExercise(item);
    if (!exercise || seen.has(exercise.id)) continue;
    seen.add(exercise.id);
    out.push(exercise);
  }
  return out;
}

/** Case/diacritic-insensitive search key. */
export function searchKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Filters by name, muscles or equipment; empty query returns the list unchanged. */
export function filterExercises(exercises: readonly Exercise[], query: string): Exercise[] {
  const q = searchKey(query);
  if (!q) return [...exercises];
  return exercises.filter((exercise) =>
    [exercise.name, exercise.category ?? '', ...exercise.muscleGroups, ...exercise.equipment].some(
      (value) => searchKey(value).includes(q),
    ),
  );
}

/** Appends a page to an already loaded list without duplicates. */
export function mergeExercisePages(
  current: readonly Exercise[],
  next: readonly Exercise[],
): Exercise[] {
  const seen = new Set(current.map((e) => e.id));
  return [...current, ...next.filter((e) => !seen.has(e.id))];
}

/** One-line description: category · equipment, or the muscles as fallback. */
export function describeExercise(exercise: Exercise): string {
  const parts = [exercise.category, ...exercise.equipment.slice(0, 2)].filter(
    (p): p is string => Boolean(p),
  );
  if (parts.length === 0 && exercise.muscleGroups.length > 0) {
    parts.push(...exercise.muscleGroups.slice(0, 2));
  }
  return parts.join(' · ');
}

/** Splits a comma-separated free-text field ("Hantle, ławka") into values. */
export function parseList(raw: string): string[] {
  return uniqueNonEmpty(
    raw
      .split(/[,;\n]/)
      .map((part) => part.trim().slice(0, 40))
      .filter(Boolean),
  ).slice(0, 8);
}

export function validateCustomExerciseDraft(
  draft: CustomExerciseDraft,
  existing: readonly Exercise[],
  editingId: string | null = null,
): { ok: true; draft: CustomExerciseDraft } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const name = draft.name.replace(/\s+/g, ' ').trim();
  if (!name) {
    errors.push('Podaj nazwę ćwiczenia');
  } else if (name.length > EXERCISE_NAME_MAX) {
    errors.push(`Nazwa może mieć maksymalnie ${EXERCISE_NAME_MAX} znaków`);
  } else if (
    existing.some(
      (e) => e.isCustom && e.id !== editingId && searchKey(e.name) === searchKey(name),
    )
  ) {
    errors.push('Masz już własne ćwiczenie o tej nazwie');
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      name,
      category: draft.category?.trim() || null,
      muscleGroups: uniqueNonEmpty(draft.muscleGroups.map((m) => m.trim())),
      equipment: uniqueNonEmpty(draft.equipment.map((m) => m.trim())),
    },
  };
}

export function createCustomExercise(draft: CustomExerciseDraft, id: string): Exercise {
  return {
    id,
    name: draft.name,
    category: draft.category,
    muscleGroups: [...draft.muscleGroups],
    equipment: [...draft.equipment],
    source: 'custom',
    isCustom: true,
    wgerId: null,
  };
}

/** Loose runtime check for data read back from storage. */
export function isExerciseLike(value: unknown): value is Exercise {
  if (value == null || typeof value !== 'object') return false;
  const e = value as Partial<Exercise>;
  return (
    typeof e.id === 'string' &&
    e.id.length > 0 &&
    typeof e.name === 'string' &&
    e.name.trim().length > 0 &&
    (e.source === 'wger' || e.source === 'custom')
  );
}

/** Fills optional/missing arrays so older or partial records stay usable. */
export function sanitizeExercise(e: Exercise): Exercise {
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  return {
    id: e.id,
    name: e.name,
    category: typeof e.category === 'string' ? e.category : null,
    muscleGroups: strings(e.muscleGroups),
    equipment: strings(e.equipment),
    source: e.source,
    isCustom: e.source === 'custom',
    wgerId: typeof e.wgerId === 'number' ? e.wgerId : null,
  };
}

/** Sort by name with Polish collation. */
export function sortExercisesByName(exercises: readonly Exercise[]): Exercise[] {
  return [...exercises].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

/** User-facing message for a failed catalogue request (`ApiErrorKind`). */
export function describeCatalogError(kind: string | undefined): {
  title: string;
  message: string;
  offline: boolean;
} {
  switch (kind) {
    case 'network':
      return {
        title: 'Brak połączenia z internetem',
        message:
          'Katalog wger jest niedostępny offline. Możesz dodać ćwiczenia własne albo te zapisane wcześniej w planach.',
        offline: true,
      };
    case 'timeout':
      return {
        title: 'Katalog nie odpowiada',
        message: 'Serwer wger odpowiada zbyt długo. Spróbuj ponownie za chwilę.',
        offline: true,
      };
    case 'http':
      return {
        title: 'Błąd serwera katalogu',
        message: 'Serwer wger zwrócił błąd. Spróbuj ponownie później.',
        offline: false,
      };
    case 'parse':
      return {
        title: 'Nieprawidłowa odpowiedź katalogu',
        message: 'Nie udało się odczytać danych z wger. Spróbuj ponownie później.',
        offline: false,
      };
    default:
      return {
        title: 'Nie udało się wczytać katalogu',
        message: 'Spróbuj ponownie. Ćwiczenia zapisane lokalnie są nadal dostępne.',
        offline: false,
      };
  }
}
