import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { StorageError } from '@/services/storage';
import {
  loadCustomExercises,
  loadWorkoutPlans,
  saveCustomExercises,
  saveWorkoutPlans,
} from '@/services/workoutPlans';
import type {
  CustomExerciseDraft,
  Exercise,
  PlanItemDraft,
  WorkoutPlan,
  WorkoutPlanDraft,
} from '@/types';
import { createId } from '@/utils';
import { createCustomExercise, sortExercisesByName } from '@/utils/exercises';
import {
  addExerciseToDraft,
  createEmptyDraft,
  draftFromPlan,
  moveDraftItem,
  planFromDraft,
  removeDraftItem,
  removePlan,
  replaceExerciseInPlans,
  updateDraftItem,
  upsertPlan,
} from '@/utils/workoutPlans';

interface WorkoutPlansContextValue {
  /** Most recently updated first. */
  plans: WorkoutPlan[];
  customExercises: Exercise[];
  isLoading: boolean;
  isSaving: boolean;
  hasLoaded: boolean;
  error: string | null;
  reload: () => Promise<void>;
  getPlan: (id: string) => WorkoutPlan | undefined;
  deletePlan: (id: string) => Promise<void>;

  /** Plan currently open in the editor (shared by editor, catalog and item screens). */
  draft: WorkoutPlanDraft | null;
  startDraft: (planId?: string | null) => WorkoutPlanDraft;
  setDraftFields: (fields: Partial<Pick<WorkoutPlanDraft, 'name' | 'notes'>>) => void;
  addExerciseToPlanDraft: (exercise: Exercise) => void;
  moveDraftItemBy: (itemId: string, direction: -1 | 1) => void;
  removeDraftItemById: (itemId: string) => void;
  updateDraftItemParams: (itemId: string, params: PlanItemDraft) => void;
  discardDraft: () => void;
  /** Persists the (already validated) draft and clears it. */
  saveDraft: () => Promise<WorkoutPlan>;

  addCustomExercise: (draft: CustomExerciseDraft) => Promise<Exercise>;
  updateCustomExercise: (id: string, draft: CustomExerciseDraft) => Promise<Exercise>;
  deleteCustomExercise: (id: string) => Promise<void>;
  clearError: () => void;
}

const WorkoutPlansContext = createContext<WorkoutPlansContextValue | null>(null);

export function WorkoutPlansProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [customExercises, setCustomExercises] = useState<Exercise[]>([]);
  const [draft, setDraft] = useState<WorkoutPlanDraft | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plansRef = useRef<WorkoutPlan[]>([]);
  const customRef = useRef<Exercise[]>([]);
  const draftRef = useRef<WorkoutPlanDraft | null>(null);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());

  const setPlansSafe = useCallback((next: WorkoutPlan[]) => {
    plansRef.current = next;
    setPlans(next);
  }, []);
  const setCustomSafe = useCallback((next: Exercise[]) => {
    customRef.current = next;
    setCustomExercises(next);
  }, []);
  const setDraftSafe = useCallback((next: WorkoutPlanDraft | null) => {
    draftRef.current = next;
    setDraft(next);
  }, []);
  const updateDraft = useCallback(
    (fn: (current: WorkoutPlanDraft) => WorkoutPlanDraft) => {
      if (draftRef.current) setDraftSafe(fn(draftRef.current));
    },
    [setDraftSafe],
  );

  const enqueueWrite = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const run = writeChainRef.current.catch(() => undefined).then(operation);
    writeChainRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const [plansResult, customResult] = await Promise.allSettled([
      loadWorkoutPlans(),
      loadCustomExercises(),
    ]);
    // Keep in-memory data for whichever read failed — never wipe on error.
    if (plansResult.status === 'fulfilled') setPlansSafe(plansResult.value);
    if (customResult.status === 'fulfilled') setCustomSafe(customResult.value);
    const failure = [plansResult, customResult].find((r) => r.status === 'rejected');
    if (failure && failure.status === 'rejected') {
      setError(
        failure.reason instanceof StorageError
          ? failure.reason.message
          : 'Nie udało się wczytać planów.',
      );
    }
    setHasLoaded(true);
    setIsLoading(false);
  }, [setCustomSafe, setPlansSafe]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const runSave = useCallback(async <T,>(operation: () => Promise<T>, fallback: string) => {
    setIsSaving(true);
    setError(null);
    try {
      return await operation();
    } catch (err) {
      const message = err instanceof StorageError ? err.message : fallback;
      setError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const getPlan = useCallback((id: string) => plans.find((p) => p.id === id), [plans]);

  const deletePlan = useCallback(
    (id: string) =>
      enqueueWrite(() =>
        runSave(async () => {
          const next = removePlan(plansRef.current, id);
          if (next.length === plansRef.current.length) {
            throw new Error('Nie znaleziono planu do usunięcia.');
          }
          await saveWorkoutPlans(next);
          setPlansSafe(next);
          if (draftRef.current?.planId === id) setDraftSafe(null);
        }, 'Nie udało się usunąć planu.'),
      ),
    [enqueueWrite, runSave, setDraftSafe, setPlansSafe],
  );

  const startDraft = useCallback(
    (planId?: string | null) => {
      const plan = planId ? plansRef.current.find((p) => p.id === planId) : undefined;
      const next = plan ? draftFromPlan(plan) : createEmptyDraft();
      setDraftSafe(next);
      return next;
    },
    [setDraftSafe],
  );

  const setDraftFields = useCallback(
    (fields: Partial<Pick<WorkoutPlanDraft, 'name' | 'notes'>>) =>
      updateDraft((current) => ({ ...current, ...fields })),
    [updateDraft],
  );

  const addExerciseToPlanDraft = useCallback(
    (exercise: Exercise) =>
      updateDraft((current) => addExerciseToDraft(current, exercise, createId('item'))),
    [updateDraft],
  );

  const moveDraftItemBy = useCallback(
    (itemId: string, direction: -1 | 1) =>
      updateDraft((current) => moveDraftItem(current, itemId, direction)),
    [updateDraft],
  );

  const removeDraftItemById = useCallback(
    (itemId: string) => updateDraft((current) => removeDraftItem(current, itemId)),
    [updateDraft],
  );

  const updateDraftItemParams = useCallback(
    (itemId: string, params: PlanItemDraft) =>
      updateDraft((current) => updateDraftItem(current, itemId, params)),
    [updateDraft],
  );

  const discardDraft = useCallback(() => setDraftSafe(null), [setDraftSafe]);

  const saveDraft = useCallback(
    () =>
      enqueueWrite(() =>
        runSave(async () => {
          const current = draftRef.current;
          if (!current) throw new Error('Brak planu do zapisania.');
          const existing = current.planId
            ? plansRef.current.find((p) => p.id === current.planId)
            : undefined;
          const plan = planFromDraft(current, existing, createId('plan'));
          const next = upsertPlan(plansRef.current, plan);
          await saveWorkoutPlans(next);
          setPlansSafe(next);
          setDraftSafe(null);
          return plan;
        }, 'Nie udało się zapisać planu.'),
      ),
    [enqueueWrite, runSave, setDraftSafe, setPlansSafe],
  );

  const addCustomExercise = useCallback(
    (input: CustomExerciseDraft) =>
      enqueueWrite(() =>
        runSave(async () => {
          const created = createCustomExercise(input, createId('custom'));
          const next = sortExercisesByName([...customRef.current, created]);
          await saveCustomExercises(next);
          setCustomSafe(next);
          return created;
        }, 'Nie udało się zapisać ćwiczenia.'),
      ),
    [enqueueWrite, runSave, setCustomSafe],
  );

  const updateCustomExercise = useCallback(
    (id: string, input: CustomExerciseDraft) =>
      enqueueWrite(() =>
        runSave(async () => {
          if (!customRef.current.some((e) => e.id === id)) {
            throw new Error('Nie znaleziono ćwiczenia do edycji.');
          }
          const updated = createCustomExercise(input, id);
          const nextCustom = sortExercisesByName(
            customRef.current.map((e) => (e.id === id ? updated : e)),
          );
          const nextPlans = replaceExerciseInPlans(plansRef.current, updated);
          await saveCustomExercises(nextCustom);
          setCustomSafe(nextCustom);
          if (nextPlans !== plansRef.current) {
            await saveWorkoutPlans(nextPlans);
            setPlansSafe(nextPlans);
          }
          if (draftRef.current) {
            const d = draftRef.current;
            setDraftSafe({
              ...d,
              items: d.items.map((item) =>
                item.exerciseId === id ? { ...item, exercise: { ...updated } } : item,
              ),
            });
          }
          return updated;
        }, 'Nie udało się zapisać ćwiczenia.'),
      ),
    [enqueueWrite, runSave, setCustomSafe, setDraftSafe, setPlansSafe],
  );

  /** Removes the exercise from the custom list only — saved plans keep their snapshot. */
  const deleteCustomExercise = useCallback(
    (id: string) =>
      enqueueWrite(() =>
        runSave(async () => {
          const next = customRef.current.filter((e) => e.id !== id);
          await saveCustomExercises(next);
          setCustomSafe(next);
        }, 'Nie udało się usunąć ćwiczenia.'),
      ),
    [enqueueWrite, runSave, setCustomSafe],
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({
      plans,
      customExercises,
      isLoading,
      isSaving,
      hasLoaded,
      error,
      reload,
      getPlan,
      deletePlan,
      draft,
      startDraft,
      setDraftFields,
      addExerciseToPlanDraft,
      moveDraftItemBy,
      removeDraftItemById,
      updateDraftItemParams,
      discardDraft,
      saveDraft,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      clearError,
    }),
    [
      plans,
      customExercises,
      isLoading,
      isSaving,
      hasLoaded,
      error,
      reload,
      getPlan,
      deletePlan,
      draft,
      startDraft,
      setDraftFields,
      addExerciseToPlanDraft,
      moveDraftItemBy,
      removeDraftItemById,
      updateDraftItemParams,
      discardDraft,
      saveDraft,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      clearError,
    ],
  );

  return <WorkoutPlansContext.Provider value={value}>{children}</WorkoutPlansContext.Provider>;
}

export function useWorkoutPlans(): WorkoutPlansContextValue {
  const context = useContext(WorkoutPlansContext);
  if (!context) {
    throw new Error('useWorkoutPlans must be used within WorkoutPlansProvider');
  }
  return context;
}
