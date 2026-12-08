import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createEmptyDraft, addExerciseToDraft, planFromDraft } from '@/utils/workoutPlans';
import type { Exercise } from '@/types';

const getItem = vi.fn();
const setItem = vi.fn();

vi.mock('./storage', () => {
  class StorageError extends Error {
    constructor(
      message: string,
      readonly cause?: unknown,
    ) {
      super(message);
      this.name = 'StorageError';
    }
  }
  return {
    StorageError,
    getItem: (...args: unknown[]) => getItem(...args),
    setItem: (...args: unknown[]) => setItem(...args),
    storageKeys: {
      workoutPlans: 'repsrest:workout_plans',
      customExercises: 'repsrest:custom_exercises',
    },
  };
});

import { StorageError } from './storage';
import {
  loadCustomExercises,
  loadWorkoutPlans,
  saveCustomExercises,
  saveWorkoutPlans,
} from './workoutPlans';

const exercise: Exercise = {
  id: 'wger:1',
  name: 'Bench Press',
  category: 'Klatka',
  muscleGroups: [],
  equipment: [],
  source: 'wger',
  isCustom: false,
  wgerId: 1,
};

function plan(id: string, updatedAt: string) {
  const draft = addExerciseToDraft({ ...createEmptyDraft(), name: id }, exercise, `${id}_item`);
  return planFromDraft(draft, undefined, id, updatedAt);
}

beforeEach(() => {
  getItem.mockReset();
  setItem.mockReset();
});

describe('loadWorkoutPlans', () => {
  it('returns [] when nothing is stored', async () => {
    getItem.mockResolvedValue(null);
    await expect(loadWorkoutPlans()).resolves.toEqual([]);
  });

  it('returns valid plans, newest first, skipping broken ones', async () => {
    getItem.mockResolvedValue([
      plan('old', '2026-12-01T10:00:00.000Z'),
      { id: 'broken' },
      plan('new', '2026-12-05T10:00:00.000Z'),
    ]);
    const result = await loadWorkoutPlans();
    expect(result.map((p) => p.id)).toEqual(['new', 'old']);
    expect(result[0].items[0].exercise.name).toBe('Bench Press');
  });

  it('throws instead of returning [] for corrupt data', async () => {
    getItem.mockResolvedValue([{ id: 1 }]);
    await expect(loadWorkoutPlans()).rejects.toBeInstanceOf(StorageError);
    getItem.mockResolvedValue({ not: 'an array' });
    await expect(loadWorkoutPlans()).rejects.toBeInstanceOf(StorageError);
  });

  it('wraps unexpected read errors', async () => {
    getItem.mockRejectedValue(new Error('disk'));
    await expect(loadWorkoutPlans()).rejects.toBeInstanceOf(StorageError);
  });
});

describe('saveWorkoutPlans', () => {
  it('writes the plans under the workout plans key', async () => {
    setItem.mockResolvedValue(undefined);
    const plans = [plan('a', '2026-12-01T10:00:00.000Z')];
    await saveWorkoutPlans(plans);
    expect(setItem).toHaveBeenCalledWith('repsrest:workout_plans', plans);
  });

  it('wraps write errors', async () => {
    setItem.mockRejectedValue(new Error('full'));
    await expect(saveWorkoutPlans([])).rejects.toBeInstanceOf(StorageError);
  });
});

describe('custom exercises storage', () => {
  it('loads only custom exercises, sorted by name', async () => {
    getItem.mockResolvedValue([
      { id: 'c2', name: 'Żuraw', source: 'custom', isCustom: true },
      { id: 'c1', name: 'Arnoldki', source: 'custom', isCustom: true, muscleGroups: ['Barki'] },
      exercise,
      { name: 'no id' },
    ]);
    const result = await loadCustomExercises();
    expect(result.map((e) => e.id)).toEqual(['c1', 'c2']);
    expect(result[1]).toMatchObject({ muscleGroups: [], equipment: [], category: null });
  });

  it('throws on corrupt data and saves under its key', async () => {
    getItem.mockResolvedValue([{ broken: true }]);
    await expect(loadCustomExercises()).rejects.toBeInstanceOf(StorageError);

    setItem.mockResolvedValue(undefined);
    await saveCustomExercises([]);
    expect(setItem).toHaveBeenCalledWith('repsrest:custom_exercises', []);
  });
});
