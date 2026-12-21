import { serializeSearchCriteria, type KindergartenSearchCriteria } from '../lib/serialize';
import type { Aggregation, KindergartenSearchListDto } from '../model/search-list';
import { api } from '@shared/api';
import type { Coord } from '@shared/types';

export type SortType = 'DISTANCE' | 'REVIEW';

export type KindergartenSearchListParams = KindergartenSearchCriteria & {
  refPoint: Coord;
  zoomLevel: number;
  rank?: 'DISTANCE' | 'REVIEW';
  page?: number;
  size?: number;
};

export function getKindergartenSearchList(params: KindergartenSearchListParams) {
  const searchParams = new URLSearchParams({
    ...serializeSearchCriteria(params),
    zoomLevel: params.zoomLevel.toString(),
    ...(params.rank && { rank: params.rank }),
    ...(params.page && { page: params.page.toString() }),
    ...(params.size && { size: params.size.toString() }),
  });

  return api
    .get('kindergarten/map-view', {
      searchParams,
    })
    .json<KindergartenSearchListDto>();
}

export type KindergartenAggregationParams = KindergartenSearchCriteria & {
  refPoint: Coord;
  zoomLevel: number;
};

export function getKindergartenAggregation(params: KindergartenAggregationParams) {
  const searchParams = new URLSearchParams({
    ...serializeSearchCriteria(params),
    zoomLevel: params.zoomLevel.toString(),
  });
  return api.get('kindergarten/map-view/aggregation', { searchParams }).json<Aggregation>();
}
