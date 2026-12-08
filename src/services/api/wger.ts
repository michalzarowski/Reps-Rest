import { WGER_DEFAULT_BASE_URL } from '@/constants';
import type { ExerciseCatalogPage } from '@/types';
import { WGER_LANGUAGE_EN, normalizeWgerExercises } from '@/utils/exercises';

import { apiRequest } from './client';
import type { WgerExerciseInfo, WgerPaginatedResponse } from './types';

export const WGER_PAGE_SIZE = 30;

function getBaseUrl(): string {
  return (
    process.env.EXPO_PUBLIC_WGER_BASE_URL?.replace(/\/$/, '') ??
    WGER_DEFAULT_BASE_URL
  );
}

export function buildExerciseInfoUrl(params: {
  limit: number;
  offset: number;
  categoryId?: number | null;
  baseUrl?: string;
}): string {
  const query = new URLSearchParams({
    limit: String(params.limit),
    offset: String(params.offset),
    language: String(WGER_LANGUAGE_EN),
  });
  if (params.categoryId != null) {
    query.set('category', String(params.categoryId));
  }
  return `${params.baseUrl ?? getBaseUrl()}/exerciseinfo/?${query.toString()}`;
}

/** Raw page from the public wger catalogue (no API key needed). */
export async function fetchExercises(params?: {
  limit?: number;
  offset?: number;
  categoryId?: number | null;
}): Promise<WgerPaginatedResponse<WgerExerciseInfo>> {
  const url = buildExerciseInfoUrl({
    limit: params?.limit ?? WGER_PAGE_SIZE,
    offset: params?.offset ?? 0,
    categoryId: params?.categoryId,
  });
  return apiRequest<WgerPaginatedResponse<WgerExerciseInfo>>(url);
}

/**
 * One catalogue page normalized to the app's `Exercise` model. Entries without
 * a usable name are skipped, so a page may hold fewer items than `limit`.
 */
export async function fetchExerciseCatalogPage(params: {
  offset: number;
  categoryId?: number | null;
  limit?: number;
}): Promise<ExerciseCatalogPage> {
  const limit = params.limit ?? WGER_PAGE_SIZE;
  const response = await fetchExercises({ ...params, limit });
  const results = Array.isArray(response?.results) ? response.results : [];
  const total = typeof response?.count === 'number' ? response.count : results.length;
  const nextOffset = params.offset + results.length;
  return {
    exercises: normalizeWgerExercises(results),
    total,
    hasMore: Boolean(response?.next) && results.length > 0,
    nextOffset,
  };
}
