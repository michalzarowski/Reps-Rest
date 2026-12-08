export { apiRequest, ApiRequestError } from './client';
export type { RequestOptions } from './client';
export {
  WGER_PAGE_SIZE,
  buildExerciseInfoUrl,
  fetchExerciseCatalogPage,
  fetchExercises,
} from './wger';
export type {
  ApiError,
  ApiErrorKind,
  WgerExerciseInfo,
  WgerPaginatedResponse,
  WgerTranslation,
} from './types';
