import type { FilterResultCount } from '../model/filters';
import { serializeSearchCriteria, type KindergartenSearchCriteria } from '../lib/serialize';
import { api } from '@shared/api';
export type FilterResultCountParams = KindergartenSearchCriteria;

export function getFilterResultCount(params: FilterResultCountParams) {
  const searchParams = new URLSearchParams(serializeSearchCriteria(params));
  return api.get('kindergarten/filters/result', { searchParams }).json<FilterResultCount>();
}
