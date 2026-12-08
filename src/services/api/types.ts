export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse' | 'unknown';

export interface ApiError {
  kind: ApiErrorKind;
  message: string;
  status?: number;
  cause?: unknown;
}

export interface WgerPaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

type WgerNamed = number | { id: number; name?: string | null; name_en?: string | null };

export interface WgerTranslation {
  id?: number;
  name?: string | null;
  /** wger language id (2 = English). */
  language?: number | null;
  description?: string | null;
}

/**
 * Raw exercise shape from `/exerciseinfo/`. Every field is optional on purpose:
 * the catalog is community-edited and older/newer API versions differ
 * (`translations[]` vs a top-level `name`). Normalized to the domain
 * `Exercise` in `src/utils/exercises.ts` before it reaches the UI.
 */
export interface WgerExerciseInfo {
  id: number;
  uuid?: string;
  name?: string | null;
  category?: WgerNamed | null;
  equipment?: WgerNamed[] | null;
  muscles?: WgerNamed[] | null;
  muscles_secondary?: WgerNamed[] | null;
  translations?: WgerTranslation[] | null;
  description?: string;
}
