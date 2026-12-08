import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiRequestError, fetchExerciseCatalogPage } from '@/services/api';
import type { ApiErrorKind } from '@/services/api';
import type { Exercise } from '@/types';
import { mergeExercisePages } from '@/utils/exercises';

type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

interface CatalogState {
  status: CatalogStatus;
  exercises: Exercise[];
  total: number;
  hasMore: boolean;
  nextOffset: number;
  isLoadingMore: boolean;
  errorKind: ApiErrorKind | null;
  /** Error while loading a further page (the loaded list stays visible). */
  loadMoreErrorKind: ApiErrorKind | null;
}

const initialState: CatalogState = {
  status: 'idle',
  exercises: [],
  total: 0,
  hasMore: false,
  nextOffset: 0,
  isLoadingMore: false,
  errorKind: null,
  loadMoreErrorKind: null,
};

function errorKindOf(error: unknown): ApiErrorKind {
  return error instanceof ApiRequestError ? error.kind : 'unknown';
}

/**
 * Paged wger catalogue for one category (`null` = all). Responses that
 * arrive after the filter changed are ignored, so results never mix.
 */
export function useExerciseCatalog(categoryId: number | null, enabled = true) {
  const [state, setState] = useState<CatalogState>(initialState);
  const requestIdRef = useRef(0);

  const loadFirstPage = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setState({ ...initialState, status: 'loading' });
    try {
      const page = await fetchExerciseCatalogPage({ offset: 0, categoryId });
      if (requestId !== requestIdRef.current) return;
      setState({
        ...initialState,
        status: 'ready',
        exercises: page.exercises,
        total: page.total,
        hasMore: page.hasMore,
        nextOffset: page.nextOffset,
      });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setState({ ...initialState, status: 'error', errorKind: errorKindOf(error) });
    }
  }, [categoryId]);

  const loadMore = useCallback(async () => {
    const current = state;
    if (current.status !== 'ready' || !current.hasMore || current.isLoadingMore) return;
    const requestId = requestIdRef.current;
    setState((s) => ({ ...s, isLoadingMore: true, loadMoreErrorKind: null }));
    try {
      const page = await fetchExerciseCatalogPage({ offset: current.nextOffset, categoryId });
      if (requestId !== requestIdRef.current) return;
      setState((s) => ({
        ...s,
        exercises: mergeExercisePages(s.exercises, page.exercises),
        total: page.total,
        hasMore: page.hasMore,
        nextOffset: page.nextOffset,
        isLoadingMore: false,
      }));
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setState((s) => ({ ...s, isLoadingMore: false, loadMoreErrorKind: errorKindOf(error) }));
    }
  }, [categoryId, state]);

  useEffect(() => {
    if (enabled) void loadFirstPage();
  }, [enabled, loadFirstPage]);

  return { ...state, retry: loadFirstPage, loadMore };
}
