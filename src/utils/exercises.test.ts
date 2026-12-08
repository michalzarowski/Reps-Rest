import { describe, expect, it } from 'vitest';

import type { Exercise } from '@/types';

import {
  createCustomExercise,
  describeCatalogError,
  describeExercise,
  filterExercises,
  mergeExercisePages,
  normalizeWgerExercise,
  normalizeWgerExercises,
  parseList,
  pickWgerName,
  validateCustomExerciseDraft,
} from './exercises';

const benchRaw = {
  id: 73,
  uuid: 'abc',
  category: { id: 11, name: 'Chest' },
  muscles: [{ id: 4, name: 'Pectoralis major', name_en: 'Chest' }],
  muscles_secondary: [
    { id: 5, name: 'Triceps brachii', name_en: 'Triceps' },
    { id: 4, name: 'Pectoralis major', name_en: 'Chest' },
  ],
  equipment: [
    { id: 1, name: 'Barbell' },
    { id: 8, name: 'Bench' },
  ],
  translations: [
    { id: 1, name: 'Bankdrücken', language: 1 },
    { id: 2, name: 'Bench Press', language: 2 },
  ],
};

function custom(name: string, id = `custom_${name}`): Exercise {
  return createCustomExercise({ name, category: null, muscleGroups: [], equipment: [] }, id);
}

describe('pickWgerName', () => {
  it('prefers the English translation', () => {
    expect(pickWgerName(benchRaw)).toBe('Bench Press');
  });

  it('falls back to any translation, then the legacy name', () => {
    expect(pickWgerName({ translations: [{ name: 'Kniebeuge', language: 1 }] })).toBe('Kniebeuge');
    expect(pickWgerName({ name: ' Squat ', translations: [] })).toBe('Squat');
    expect(pickWgerName({ translations: [{ name: '   ', language: 2 }] })).toBeNull();
  });

  it('strips html from names', () => {
    expect(pickWgerName({ translations: [{ name: '<p>Dips</p>', language: 2 }] })).toBe('Dips');
  });
});

describe('normalizeWgerExercise', () => {
  it('maps wger data to the domain model with Polish labels', () => {
    expect(normalizeWgerExercise(benchRaw)).toEqual({
      id: 'wger:73',
      name: 'Bench Press',
      category: 'Klatka',
      muscleGroups: ['Klatka', 'Triceps'],
      equipment: ['Sztanga', 'Ławka'],
      source: 'wger',
      isCustom: false,
      wgerId: 73,
    });
  });

  it('tolerates missing or numeric-only fields', () => {
    const result = normalizeWgerExercise({
      id: 5,
      translations: [{ name: 'Mystery move', language: 2 }],
      category: 11,
      muscles: [3, 4],
      equipment: null,
    });
    expect(result).toMatchObject({
      id: 'wger:5',
      category: null,
      muscleGroups: [],
      equipment: [],
    });
  });

  it('keeps unknown names untranslated', () => {
    const result = normalizeWgerExercise({
      id: 9,
      translations: [{ name: 'X', language: 2 }],
      category: { id: 99, name: 'Stretching' },
      equipment: [{ id: 20, name: 'Trap bar' }],
    });
    expect(result?.category).toBe('Stretching');
    expect(result?.equipment).toEqual(['Trap bar']);
  });

  it('rejects entries without id or name', () => {
    expect(normalizeWgerExercise(null)).toBeNull();
    expect(normalizeWgerExercise({ id: 'x', name: 'A' })).toBeNull();
    expect(normalizeWgerExercise({ id: 1, translations: [] })).toBeNull();
  });

  it('drops invalid and duplicate entries from a list', () => {
    const list = normalizeWgerExercises([benchRaw, { id: 2 }, benchRaw, 'junk']);
    expect(list.map((e) => e.id)).toEqual(['wger:73']);
    expect(normalizeWgerExercises(undefined)).toEqual([]);
  });
});

describe('filterExercises', () => {
  const bench = normalizeWgerExercise(benchRaw) as Exercise;
  const row = createCustomExercise(
    { name: 'Wiosłowanie hantlem', category: 'Plecy', muscleGroups: ['Plecy'], equipment: ['Hantle'] },
    'custom_1',
  );

  it('matches name, muscle and equipment, ignoring case and Polish diacritics', () => {
    expect(filterExercises([bench, row], 'bench')).toEqual([bench]);
    expect(filterExercises([bench, row], 'WIOSLOWANIE')).toEqual([row]);
    expect(filterExercises([bench, row], 'triceps')).toEqual([bench]);
    expect(filterExercises([bench, row], 'hantle')).toEqual([row]);
    expect(filterExercises([bench, row], '  ')).toEqual([bench, row]);
  });

  it('describes an exercise in one line', () => {
    expect(describeExercise(bench)).toBe('Klatka · Sztanga · Ławka');
    expect(describeExercise(custom('A'))).toBe('');
  });
});

describe('mergeExercisePages', () => {
  it('appends without duplicates', () => {
    const a = custom('A');
    const b = custom('B');
    expect(mergeExercisePages([a], [a, b]).map((e) => e.id)).toEqual([a.id, b.id]);
  });
});

describe('custom exercises', () => {
  it('parses comma-separated lists', () => {
    expect(parseList(' plecy, Biceps ,plecy,, ')).toEqual(['plecy', 'Biceps']);
    expect(parseList('')).toEqual([]);
  });

  it('validates the name and duplicates', () => {
    const existing = [custom('Martwy ciąg rumuński', 'c1')];
    expect(
      validateCustomExerciseDraft({ name: ' ', category: null, muscleGroups: [], equipment: [] }, existing),
    ).toEqual({ ok: false, errors: ['Podaj nazwę ćwiczenia'] });

    const duplicate = validateCustomExerciseDraft(
      { name: 'martwy  ciag rumunski', category: null, muscleGroups: [], equipment: [] },
      existing,
    );
    expect(duplicate.ok).toBe(false);

    // Editing the same exercise keeps its own name.
    expect(
      validateCustomExerciseDraft(
        { name: 'Martwy ciąg rumuński', category: null, muscleGroups: [], equipment: [] },
        existing,
        'c1',
      ).ok,
    ).toBe(true);

    expect(
      validateCustomExerciseDraft(
        { name: 'x'.repeat(61), category: null, muscleGroups: [], equipment: [] },
        [],
      ).ok,
    ).toBe(false);
  });

  it('normalizes a valid draft', () => {
    const result = validateCustomExerciseDraft(
      { name: '  Face   pull ', category: ' ', muscleGroups: ['Barki', 'barki'], equipment: [] },
      [],
    );
    expect(result).toEqual({
      ok: true,
      draft: { name: 'Face pull', category: null, muscleGroups: ['Barki'], equipment: [] },
    });
  });

  it('creates a custom exercise', () => {
    expect(custom('Face pull', 'custom_x')).toMatchObject({
      id: 'custom_x',
      source: 'custom',
      isCustom: true,
    });
  });
});

describe('describeCatalogError', () => {
  it('marks network problems as offline', () => {
    expect(describeCatalogError('network').offline).toBe(true);
    expect(describeCatalogError('timeout').offline).toBe(true);
    expect(describeCatalogError('http').offline).toBe(false);
    expect(describeCatalogError(undefined).title).toMatch(/katalog/i);
  });
});
