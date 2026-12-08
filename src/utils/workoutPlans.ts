import type {
  Exercise,
  PlanItemDraft,
  WorkoutPlan,
  WorkoutPlanDraft,
  WorkoutPlanItem,
} from '@/types';

import { isExerciseLike, sanitizeExercise } from './exercises';

export const PLAN_NAME_MAX = 60;
export const PLAN_NOTES_MAX = 300;
export const PLAN_MAX_ITEMS = 40;
export const SETS_MIN = 1;
export const SETS_MAX = 20;
export const REPS_MIN = 1;
export const REPS_MAX = 100;
export const REST_MAX_SECONDS = 600;
export const ITEM_NOTES_MAX = 200;

export const DEFAULT_PLAN_ITEM: PlanItemDraft = {
  sets: 3,
  repMin: 8,
  repMax: 12,
  restSeconds: 90,
};

// ---------------------------------------------------------------------------
// Drafts
// ---------------------------------------------------------------------------

export function createEmptyDraft(): WorkoutPlanDraft {
  return { planId: null, name: '', notes: '', items: [] };
}

export function draftFromPlan(plan: WorkoutPlan): WorkoutPlanDraft {
  return {
    planId: plan.id,
    name: plan.name,
    notes: plan.notes ?? '',
    items: sortPlanItems(plan.items).map((item) => ({ ...item, exercise: { ...item.exercise } })),
  };
}

/** Re-numbers `order` to 0…n-1 following the array order. */
export function reindexItems(items: readonly WorkoutPlanItem[]): WorkoutPlanItem[] {
  return items.map((item, index) => (item.order === index ? item : { ...item, order: index }));
}

export function sortPlanItems(items: readonly WorkoutPlanItem[]): WorkoutPlanItem[] {
  return reindexItems([...items].sort((a, b) => a.order - b.order));
}

export function createPlanItem(
  exercise: Exercise,
  id: string,
  order: number,
  params: PlanItemDraft = DEFAULT_PLAN_ITEM,
): WorkoutPlanItem {
  return {
    id,
    exerciseId: exercise.id,
    exercise: { ...exercise },
    order,
    sets: params.sets,
    repMin: params.repMin,
    repMax: params.repMax,
    restSeconds: params.restSeconds,
    ...(params.notes ? { notes: params.notes } : {}),
  };
}

export function addExerciseToDraft(
  draft: WorkoutPlanDraft,
  exercise: Exercise,
  itemId: string,
): WorkoutPlanDraft {
  if (draft.items.length >= PLAN_MAX_ITEMS) return draft;
  const item = createPlanItem(exercise, itemId, draft.items.length);
  return { ...draft, items: [...draft.items, item] };
}

export function removeDraftItem(draft: WorkoutPlanDraft, itemId: string): WorkoutPlanDraft {
  return { ...draft, items: reindexItems(draft.items.filter((item) => item.id !== itemId)) };
}

/** Moves an item one step up (-1) or down (+1); out-of-range moves are ignored. */
export function moveDraftItem(
  draft: WorkoutPlanDraft,
  itemId: string,
  direction: -1 | 1,
): WorkoutPlanDraft {
  const index = draft.items.findIndex((item) => item.id === itemId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= draft.items.length) return draft;
  const items = [...draft.items];
  [items[index], items[target]] = [items[target], items[index]];
  return { ...draft, items: reindexItems(items) };
}

export function updateDraftItem(
  draft: WorkoutPlanDraft,
  itemId: string,
  params: PlanItemDraft,
): WorkoutPlanDraft {
  return {
    ...draft,
    items: draft.items.map((item) => {
      if (item.id !== itemId) return item;
      const { notes: _old, ...rest } = item;
      return {
        ...rest,
        sets: params.sets,
        repMin: params.repMin,
        repMax: params.repMax,
        restSeconds: params.restSeconds,
        ...(params.notes ? { notes: params.notes } : {}),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function parseIntStrict(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

export function validatePlanItemDraft(params: PlanItemDraft): string[] {
  const errors: string[] = [];
  const isInt = Number.isInteger;
  if (!isInt(params.sets) || params.sets < SETS_MIN || params.sets > SETS_MAX) {
    errors.push(`Liczba serii musi być liczbą całkowitą od ${SETS_MIN} do ${SETS_MAX}`);
  }
  const repsOk = (v: number) => isInt(v) && v >= REPS_MIN && v <= REPS_MAX;
  if (!repsOk(params.repMin) || !repsOk(params.repMax)) {
    errors.push(`Powtórzenia muszą być liczbami całkowitymi od ${REPS_MIN} do ${REPS_MAX}`);
  } else if (params.repMin > params.repMax) {
    errors.push('Minimalna liczba powtórzeń nie może być większa niż maksymalna');
  }
  if (
    !isInt(params.restSeconds) ||
    params.restSeconds < 0 ||
    params.restSeconds > REST_MAX_SECONDS
  ) {
    errors.push(`Przerwa musi mieć od 0 do ${REST_MAX_SECONDS} s`);
  }
  if ((params.notes ?? '').length > ITEM_NOTES_MAX) {
    errors.push(`Notatka może mieć maksymalnie ${ITEM_NOTES_MAX} znaków`);
  }
  return errors;
}

/**
 * Parses the item form. Reps accept a single value ("10") or a range
 * ("8-12", "8–12"); a single value means repMin = repMax.
 */
export function parsePlanItemForm(input: {
  setsText: string;
  repsText: string;
  restText: string;
  notesText: string;
}): { ok: true; draft: PlanItemDraft } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const sets = parseIntStrict(input.setsText);
  if (sets == null) errors.push('Podaj liczbę serii');

  let repMin: number | null = null;
  let repMax: number | null = null;
  const repsMatch = input.repsText.trim().match(/^(\d+)\s*(?:[-–—]\s*(\d+))?$/);
  if (repsMatch) {
    repMin = Number(repsMatch[1]);
    repMax = repsMatch[2] != null ? Number(repsMatch[2]) : repMin;
  } else {
    errors.push('Podaj powtórzenia jako liczbę (np. 10) albo zakres (np. 8-12)');
  }

  const rest = parseIntStrict(input.restText);
  if (rest == null) errors.push('Podaj przerwę w sekundach');

  if (errors.length > 0) return { ok: false, errors };

  const notes = input.notesText.trim();
  const draft: PlanItemDraft = {
    sets: sets as number,
    repMin: repMin as number,
    repMax: repMax as number,
    restSeconds: rest as number,
    ...(notes ? { notes } : {}),
  };
  const rangeErrors = validatePlanItemDraft(draft);
  return rangeErrors.length > 0 ? { ok: false, errors: rangeErrors } : { ok: true, draft };
}

export function validatePlanDraft(
  draft: WorkoutPlanDraft,
  existingPlans: readonly WorkoutPlan[],
): string[] {
  const errors: string[] = [];
  const name = normalizePlanName(draft.name);
  if (!name) {
    errors.push('Podaj nazwę planu');
  } else if (name.length > PLAN_NAME_MAX) {
    errors.push(`Nazwa planu może mieć maksymalnie ${PLAN_NAME_MAX} znaków`);
  } else if (
    existingPlans.some(
      (plan) =>
        plan.id !== draft.planId && plan.name.toLocaleLowerCase('pl') === name.toLocaleLowerCase('pl'),
    )
  ) {
    errors.push('Masz już plan o tej nazwie');
  }
  if (draft.notes.trim().length > PLAN_NOTES_MAX) {
    errors.push(`Opis planu może mieć maksymalnie ${PLAN_NOTES_MAX} znaków`);
  }
  if (draft.items.length === 0) {
    errors.push('Dodaj co najmniej jedno ćwiczenie');
  }
  if (draft.items.length > PLAN_MAX_ITEMS) {
    errors.push(`Plan może mieć maksymalnie ${PLAN_MAX_ITEMS} ćwiczeń`);
  }
  draft.items.forEach((item, index) => {
    const itemErrors = validatePlanItemDraft(item);
    if (itemErrors.length > 0) {
      errors.push(`Ćwiczenie ${index + 1} (${item.exercise.name}): ${itemErrors[0]}`);
    }
  });
  return errors;
}

export function normalizePlanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Plans collection
// ---------------------------------------------------------------------------

/** Builds the stored plan from a validated draft. */
export function planFromDraft(
  draft: WorkoutPlanDraft,
  existing: WorkoutPlan | undefined,
  newId: string,
  nowIso: string = new Date().toISOString(),
): WorkoutPlan {
  const notes = draft.notes.trim();
  return {
    id: existing?.id ?? draft.planId ?? newId,
    name: normalizePlanName(draft.name),
    ...(notes ? { notes } : {}),
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    items: reindexItems(draft.items),
  };
}

/** Most recently updated first. */
export function sortPlans(plans: readonly WorkoutPlan[]): WorkoutPlan[] {
  return [...plans].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertPlan(plans: readonly WorkoutPlan[], plan: WorkoutPlan): WorkoutPlan[] {
  return sortPlans([...plans.filter((p) => p.id !== plan.id), plan]);
}

export function removePlan(plans: readonly WorkoutPlan[], id: string): WorkoutPlan[] {
  return plans.filter((p) => p.id !== id);
}

/** Every distinct exercise used in saved plans (offline fallback for the catalog). */
export function exercisesFromPlans(plans: readonly WorkoutPlan[]): Exercise[] {
  const byId = new Map<string, Exercise>();
  for (const plan of plans) {
    for (const item of plan.items) {
      if (!byId.has(item.exerciseId)) byId.set(item.exerciseId, item.exercise);
    }
  }
  return [...byId.values()];
}

/** Keeps plan snapshots in sync after a custom exercise is renamed/edited. */
export function replaceExerciseInPlans(
  plans: readonly WorkoutPlan[],
  exercise: Exercise,
): WorkoutPlan[] {
  return plans.map((plan) =>
    plan.items.some((item) => item.exerciseId === exercise.id)
      ? {
          ...plan,
          items: plan.items.map((item) =>
            item.exerciseId === exercise.id ? { ...item, exercise: { ...exercise } } : item,
          ),
        }
      : plan,
  );
}

export function countPlansUsingExercise(
  plans: readonly WorkoutPlan[],
  exerciseId: string,
): number {
  return plans.filter((plan) => plan.items.some((item) => item.exerciseId === exerciseId)).length;
}

// ---------------------------------------------------------------------------
// Storage guards
// ---------------------------------------------------------------------------

function isPlanItemLike(value: unknown): value is WorkoutPlanItem {
  if (value == null || typeof value !== 'object') return false;
  const item = value as Partial<WorkoutPlanItem>;
  return (
    typeof item.id === 'string' &&
    typeof item.exerciseId === 'string' &&
    isExerciseLike(item.exercise) &&
    validatePlanItemDraft({
      sets: item.sets as number,
      repMin: item.repMin as number,
      repMax: item.repMax as number,
      restSeconds: item.restSeconds as number,
      notes: typeof item.notes === 'string' ? item.notes : undefined,
    }).length === 0
  );
}

/**
 * Reads a stored plan defensively. Invalid items are dropped; a plan without
 * id/name is rejected (`null`).
 */
export function sanitizeStoredPlan(value: unknown): WorkoutPlan | null {
  if (value == null || typeof value !== 'object') return null;
  const plan = value as Partial<WorkoutPlan>;
  if (
    typeof plan.id !== 'string' ||
    typeof plan.name !== 'string' ||
    !plan.name.trim() ||
    typeof plan.createdAt !== 'string' ||
    typeof plan.updatedAt !== 'string'
  ) {
    return null;
  }
  const items = (Array.isArray(plan.items) ? plan.items : [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => isPlanItemLike(item))
    .map(({ item, index }) => {
      const valid = item as WorkoutPlanItem;
      return {
        id: valid.id,
        exerciseId: valid.exerciseId,
        exercise: sanitizeExercise(valid.exercise),
        order: typeof valid.order === 'number' ? valid.order : index,
        sets: valid.sets,
        repMin: valid.repMin,
        repMax: valid.repMax,
        restSeconds: valid.restSeconds,
        ...(valid.notes ? { notes: valid.notes } : {}),
      } satisfies WorkoutPlanItem;
    });
  return {
    id: plan.id,
    name: plan.name,
    ...(typeof plan.notes === 'string' && plan.notes ? { notes: plan.notes } : {}),
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
    items: sortPlanItems(items),
  };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function formatReps(item: Pick<WorkoutPlanItem, 'repMin' | 'repMax'>): string {
  return item.repMin === item.repMax ? `${item.repMin}` : `${item.repMin}–${item.repMax}`;
}

export function formatRest(seconds: number): string {
  if (seconds === 0) return 'bez przerwy';
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

/** "3 × 8–12 · przerwa 90 s" */
export function formatPlanItemSummary(item: WorkoutPlanItem): string {
  const rest = item.restSeconds === 0 ? 'bez przerwy' : `przerwa ${formatRest(item.restSeconds)}`;
  return `${item.sets} × ${formatReps(item)} · ${rest}`;
}

export function exerciseCountLabel(count: number): string {
  if (count === 1) return '1 ćwiczenie';
  const lastTwo = count % 100;
  const last = count % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
    return `${count} ćwiczenia`;
  }
  return `${count} ćwiczeń`;
}

export function totalSets(plan: Pick<WorkoutPlan, 'items'>): number {
  return plan.items.reduce((sum, item) => sum + item.sets, 0);
}

export function seriesCountLabel(count: number): string {
  if (count === 1) return '1 seria';
  const lastTwo = count % 100;
  const last = count % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} serie`;
  return `${count} serii`;
}

/** Same draft content as the saved plan → nothing to save. */
export function isDraftDirty(draft: WorkoutPlanDraft, original: WorkoutPlanDraft): boolean {
  return JSON.stringify(draft) !== JSON.stringify(original);
}
