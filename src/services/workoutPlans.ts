import type { Exercise, WorkoutPlan } from '@/types';
import { isExerciseLike, sanitizeExercise, sortExercisesByName } from '@/utils/exercises';
import { sanitizeStoredPlan, sortPlans } from '@/utils/workoutPlans';

import { StorageError, getItem, setItem, storageKeys } from './storage';

/**
 * Load saved workout plans (most recently updated first). Plans embed a
 * snapshot of every exercise, so they open without network access.
 * Returns [] when nothing is stored; throws StorageError on read/parse failure
 * so the caller keeps in-memory state instead of wiping user data.
 */
export async function loadWorkoutPlans(): Promise<WorkoutPlan[]> {
  try {
    const stored = await getItem<unknown>(storageKeys.workoutPlans);
    if (stored == null) return [];
    if (!Array.isArray(stored)) {
      throw new StorageError('Nieprawidłowy format planów w pamięci lokalnej');
    }
    const valid = stored
      .map((item) => sanitizeStoredPlan(item))
      .filter((plan): plan is WorkoutPlan => plan !== null);
    if (stored.length > 0 && valid.length === 0) {
      throw new StorageError('Nie udało się odczytać zapisanych planów (uszkodzone dane)');
    }
    return sortPlans(valid);
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError('Nie udało się wczytać planów', error);
  }
}

export async function saveWorkoutPlans(plans: readonly WorkoutPlan[]): Promise<void> {
  try {
    await setItem(storageKeys.workoutPlans, [...plans]);
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError('Nie udało się zapisać planów', error);
  }
}

/** Load the user's own exercises (sorted by name). */
export async function loadCustomExercises(): Promise<Exercise[]> {
  try {
    const stored = await getItem<unknown>(storageKeys.customExercises);
    if (stored == null) return [];
    if (!Array.isArray(stored)) {
      throw new StorageError('Nieprawidłowy format własnych ćwiczeń w pamięci lokalnej');
    }
    const valid = stored
      .filter(isExerciseLike)
      .map(sanitizeExercise)
      .filter((exercise) => exercise.isCustom);
    if (stored.length > 0 && valid.length === 0) {
      throw new StorageError('Nie udało się odczytać własnych ćwiczeń (uszkodzone dane)');
    }
    return sortExercisesByName(valid);
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError('Nie udało się wczytać własnych ćwiczeń', error);
  }
}

export async function saveCustomExercises(exercises: readonly Exercise[]): Promise<void> {
  try {
    await setItem(storageKeys.customExercises, [...exercises]);
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError('Nie udało się zapisać własnych ćwiczeń', error);
  }
}
