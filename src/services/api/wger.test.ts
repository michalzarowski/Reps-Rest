import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiRequestError } from './client';
import { buildExerciseInfoUrl, fetchExerciseCatalogPage } from './wger';

function mockFetch(impl: () => Promise<unknown>) {
  const fn = vi.fn(impl);
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildExerciseInfoUrl', () => {
  it('builds a paged, English, optionally category-filtered URL', () => {
    expect(buildExerciseInfoUrl({ limit: 30, offset: 60, baseUrl: 'https://x/api/v2' })).toBe(
      'https://x/api/v2/exerciseinfo/?limit=30&offset=60&language=2',
    );
    expect(
      buildExerciseInfoUrl({ limit: 30, offset: 0, categoryId: 11, baseUrl: 'https://x/api/v2' }),
    ).toBe('https://x/api/v2/exerciseinfo/?limit=30&offset=0&language=2&category=11');
  });
});

describe('fetchExerciseCatalogPage', () => {
  it('normalizes results and computes paging', async () => {
    const fetchFn = mockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        count: 3,
        next: 'https://wger.de/api/v2/exerciseinfo/?offset=2',
        previous: null,
        results: [
          { id: 1, translations: [{ name: 'Squat', language: 2 }], category: { id: 9, name: 'Legs' } },
          { id: 2, translations: [] },
        ],
      }),
    }));
    const page = await fetchExerciseCatalogPage({ offset: 0, limit: 2, categoryId: 9 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0])).toContain('category=9');
    expect(page.exercises).toHaveLength(1);
    expect(page.exercises[0]).toMatchObject({ id: 'wger:1', name: 'Squat', category: 'Nogi' });
    expect(page).toMatchObject({ total: 3, hasMore: true, nextOffset: 2 });
  });

  it('reports the last page and an empty result', async () => {
    mockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ count: 0, next: null, previous: null, results: [] }),
    }));
    await expect(fetchExerciseCatalogPage({ offset: 0 })).resolves.toEqual({
      exercises: [],
      total: 0,
      hasMore: false,
      nextOffset: 0,
    });
  });

  it('maps a failed connection to a network error', async () => {
    mockFetch(async () => {
      throw new TypeError('Network request failed');
    });
    const error = await fetchExerciseCatalogPage({ offset: 0 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect((error as ApiRequestError).kind).toBe('network');
  });

  it('maps a non-2xx response to an http error', async () => {
    mockFetch(async () => ({ ok: false, status: 503, json: async () => ({}) }));
    const error = await fetchExerciseCatalogPage({ offset: 0 }).catch((e: unknown) => e);
    expect((error as ApiRequestError).kind).toBe('http');
    expect((error as ApiRequestError).status).toBe(503);
  });
});
