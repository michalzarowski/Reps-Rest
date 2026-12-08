import { describe, expect, it } from 'vitest';

import type { Exercise, WorkoutPlan, WorkoutPlanDraft } from '@/types';

import { createCustomExercise } from './exercises';
import {
  DEFAULT_PLAN_ITEM,
  addExerciseToDraft,
  countPlansUsingExercise,
  createEmptyDraft,
  draftFromPlan,
  exerciseCountLabel,
  exercisesFromPlans,
  formatPlanItemSummary,
  formatRest,
  isDraftDirty,
  moveDraftItem,
  parsePlanItemForm,
  planFromDraft,
  removeDraftItem,
  replaceExerciseInPlans,
  sanitizeStoredPlan,
  seriesCountLabel,
  sortPlans,
  totalSets,
  updateDraftItem,
  upsertPlan,
  validatePlanDraft,
  validatePlanItemDraft,
} from './workoutPlans';

const squat: Exercise = {
  id: 'wger:111',
  name: 'Squat',
  category: 'Nogi',
  muscleGroups: ['Czworogłowe'],
  equipment: ['Sztanga'],
  source: 'wger',
  isCustom: false,
  wgerId: 111,
};
const row = createCustomExercise(
  { name: 'Wiosłowanie', category: 'Plecy', muscleGroups: [], equipment: [] },
  'custom_row',
);

function draftWith(...exercises: Exercise[]): WorkoutPlanDraft {
  return exercises.reduce(
    (draft, exercise, index) => addExerciseToDraft(draft, exercise, `item_${index}`),
    { ...createEmptyDraft(), name: 'Full body' },
  );
}

describe('draft editing', () => {
  it('adds exercises with default parameters and sequential order', () => {
    const draft = draftWith(squat, row, squat);
    expect(draft.items.map((i) => [i.id, i.order, i.exerciseId])).toEqual([
      ['item_0', 0, 'wger:111'],
      ['item_1', 1, 'custom_row'],
      ['item_2', 2, 'wger:111'],
    ]);
    expect(draft.items[0]).toMatchObject(DEFAULT_PLAN_ITEM);
    expect(draft.items[0].exercise).toEqual(squat);
    expect(draft.items[0].exercise).not.toBe(squat);
  });

  it('moves items up/down and ignores out-of-range moves', () => {
    const draft = draftWith(squat, row);
    const moved = moveDraftItem(draft, 'item_1', -1);
    expect(moved.items.map((i) => i.id)).toEqual(['item_1', 'item_0']);
    expect(moved.items.map((i) => i.order)).toEqual([0, 1]);
    expect(moveDraftItem(draft, 'item_0', -1)).toBe(draft);
    expect(moveDraftItem(draft, 'item_1', 1)).toBe(draft);
    expect(moveDraftItem(draft, 'missing', 1)).toBe(draft);
  });

  it('removes items and re-indexes order', () => {
    const draft = removeDraftItem(draftWith(squat, row, squat), 'item_0');
    expect(draft.items.map((i) => [i.id, i.order])).toEqual([
      ['item_1', 0],
      ['item_2', 1],
    ]);
  });

  it('updates item parameters and clears empty notes', () => {
    let draft = updateDraftItem(draftWith(squat), 'item_0', {
      sets: 5,
      repMin: 5,
      repMax: 5,
      restSeconds: 180,
      notes: 'pauza',
    });
    expect(draft.items[0]).toMatchObject({ sets: 5, repMin: 5, repMax: 5, restSeconds: 180, notes: 'pauza' });
    draft = updateDraftItem(draft, 'item_0', { sets: 3, repMin: 8, repMax: 10, restSeconds: 90 });
    expect(draft.items[0].notes).toBeUndefined();
  });

  it('detects unsaved changes', () => {
    const original = draftWith(squat);
    expect(isDraftDirty(original, draftWith(squat))).toBe(false);
    expect(isDraftDirty({ ...original, name: 'Inny' }, original)).toBe(true);
  });
});

describe('item form parsing', () => {
  it('accepts single values and ranges', () => {
    expect(parsePlanItemForm({ setsText: '4', repsText: '8-12', restText: '90', notesText: '' })).toEqual({
      ok: true,
      draft: { sets: 4, repMin: 8, repMax: 12, restSeconds: 90 },
    });
    expect(
      parsePlanItemForm({ setsText: '5', repsText: ' 5 ', restText: '0', notesText: ' tempo ' }),
    ).toEqual({ ok: true, draft: { sets: 5, repMin: 5, repMax: 5, restSeconds: 0, notes: 'tempo' } });
    expect(parsePlanItemForm({ setsText: '3', repsText: '10–15', restText: '60', notesText: '' }).ok).toBe(true);
  });

  it('rejects malformed and out-of-range values', () => {
    const bad = parsePlanItemForm({ setsText: 'a', repsText: '8-', restText: '1,5', notesText: '' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors).toHaveLength(3);

    const reversed = parsePlanItemForm({ setsText: '3', repsText: '12-8', restText: '60', notesText: '' });
    expect(reversed).toEqual({
      ok: false,
      errors: ['Minimalna liczba powtórzeń nie może być większa niż maksymalna'],
    });

    expect(parsePlanItemForm({ setsText: '0', repsText: '5', restText: '60', notesText: '' }).ok).toBe(false);
    expect(parsePlanItemForm({ setsText: '3', repsText: '5', restText: '601', notesText: '' }).ok).toBe(false);
    expect(validatePlanItemDraft({ sets: 3, repMin: 5, repMax: 5, restSeconds: 60, notes: 'x'.repeat(201) })).toHaveLength(1);
  });
});

describe('validatePlanDraft', () => {
  const existing: WorkoutPlan = planFromDraft(draftWith(squat), undefined, 'plan_1', '2026-12-01T10:00:00.000Z');

  it('requires a name and at least one exercise', () => {
    expect(validatePlanDraft(createEmptyDraft(), [])).toEqual([
      'Podaj nazwę planu',
      'Dodaj co najmniej jedno ćwiczenie',
    ]);
  });

  it('rejects duplicate names except for the plan being edited', () => {
    const copy = { ...draftWith(row), name: '  full BODY ' };
    expect(validatePlanDraft(copy, [existing])).toEqual(['Masz już plan o tej nazwie']);
    expect(validatePlanDraft({ ...draftFromPlan(existing) }, [existing])).toEqual([]);
  });

  it('reports invalid items by position', () => {
    const draft = draftWith(squat);
    draft.items[0] = { ...draft.items[0], repMin: 12, repMax: 8 };
    expect(validatePlanDraft(draft, [])[0]).toMatch(/^Ćwiczenie 1 \(Squat\)/);
  });
});

describe('plans collection', () => {
  it('creates a plan from a draft and keeps createdAt on edit', () => {
    const created = planFromDraft(
      { ...draftWith(squat), name: '  Nogi   A ', notes: ' ' },
      undefined,
      'plan_new',
      '2026-12-01T10:00:00.000Z',
    );
    expect(created).toMatchObject({
      id: 'plan_new',
      name: 'Nogi A',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(created.notes).toBeUndefined();

    const edited = planFromDraft(
      { ...draftFromPlan(created), notes: 'Pon' },
      created,
      'ignored',
      '2026-12-05T10:00:00.000Z',
    );
    expect(edited).toMatchObject({
      id: 'plan_new',
      notes: 'Pon',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-05T10:00:00.000Z',
    });
  });

  it('sorts by last update and upserts', () => {
    const a = planFromDraft(draftWith(squat), undefined, 'a', '2026-12-01T10:00:00.000Z');
    const b = planFromDraft({ ...draftWith(row), name: 'B' }, undefined, 'b', '2026-12-03T10:00:00.000Z');
    expect(sortPlans([a, b]).map((p) => p.id)).toEqual(['b', 'a']);
    const aUpdated = { ...a, updatedAt: '2026-12-04T10:00:00.000Z' };
    expect(upsertPlan([b, a], aUpdated).map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('collects exercises from plans and keeps snapshots in sync', () => {
    const plan = planFromDraft(draftWith(squat, row, squat), undefined, 'p', '2026-12-01T10:00:00.000Z');
    expect(exercisesFromPlans([plan]).map((e) => e.id)).toEqual(['wger:111', 'custom_row']);
    expect(countPlansUsingExercise([plan], 'custom_row')).toBe(1);

    const renamed = { ...row, name: 'Wiosłowanie sztangą' };
    const [updated] = replaceExerciseInPlans([plan], renamed);
    expect(updated.items[1].exercise.name).toBe('Wiosłowanie sztangą');
    expect(updated.items[0]).toBe(plan.items[0]);
  });
});

describe('sanitizeStoredPlan', () => {
  const plan = planFromDraft(draftWith(squat, row), undefined, 'p', '2026-12-01T10:00:00.000Z');

  it('round-trips a valid plan', () => {
    expect(sanitizeStoredPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it('drops invalid items and fixes order', () => {
    const stored = {
      ...plan,
      items: [{ ...plan.items[1], order: 5 }, { id: 'broken', sets: 3 }, { ...plan.items[0], order: 1 }],
    };
    const result = sanitizeStoredPlan(stored);
    expect(result?.items.map((i) => [i.id, i.order])).toEqual([
      ['item_0', 0],
      ['item_1', 1],
    ]);
  });

  it('fills missing exercise arrays from older data', () => {
    const stored = JSON.parse(JSON.stringify(plan));
    delete stored.items[0].exercise.muscleGroups;
    delete stored.items[0].exercise.category;
    const result = sanitizeStoredPlan(stored);
    expect(result?.items[0].exercise.muscleGroups).toEqual([]);
    expect(result?.items[0].exercise.category).toBeNull();
  });

  it('rejects plans without id or name', () => {
    expect(sanitizeStoredPlan({ ...plan, name: ' ' })).toBeNull();
    expect(sanitizeStoredPlan({ name: 'X' })).toBeNull();
    expect(sanitizeStoredPlan(null)).toBeNull();
  });
});

describe('formatting', () => {
  it('formats item summaries and rest', () => {
    const [item] = draftWith(squat).items;
    expect(formatPlanItemSummary(item)).toBe('3 × 8–12 · przerwa 1 min 30 s');
    expect(formatPlanItemSummary({ ...item, repMin: 5, repMax: 5, restSeconds: 0 })).toBe('3 × 5 · bez przerwy');
    expect(formatRest(45)).toBe('45 s');
    expect(formatRest(120)).toBe('2 min');
  });

  it('uses Polish plural forms', () => {
    expect(exerciseCountLabel(1)).toBe('1 ćwiczenie');
    expect(exerciseCountLabel(3)).toBe('3 ćwiczenia');
    expect(exerciseCountLabel(5)).toBe('5 ćwiczeń');
    expect(exerciseCountLabel(12)).toBe('12 ćwiczeń');
    expect(exerciseCountLabel(22)).toBe('22 ćwiczenia');
    expect(seriesCountLabel(1)).toBe('1 seria');
    expect(seriesCountLabel(4)).toBe('4 serie');
    expect(seriesCountLabel(15)).toBe('15 serii');
    expect(totalSets(draftWith(squat, row))).toBe(6);
  });
});
