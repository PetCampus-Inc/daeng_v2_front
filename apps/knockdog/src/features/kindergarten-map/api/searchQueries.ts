// FIXME: entities로 이동!

import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { DEFAULT_DISTANCE, DEFAULT_MAP_CENTER } from '../config/map';
import type { SearchState } from '../lib/searchMachine';
import { boundsSnapshotToBounds } from '../lib/bounds';
import {
  getKindergartenAggregation,
  getKindergartenSearchList,
  toKindergartenList,
  type SortType,
} from '@entities/kindergarten';
import type { BookmarkItem } from '@entities/bookmark';
import type { MemoItem } from '@entities/memo';
import { isValidCoord, serializeCoords } from '@shared/lib';
import { serializeBoundSnapshot } from '@entities/kindergarten/lib/serialize';
import { isValidBoundsSnapshot } from '@entities/kindergarten/lib/is';

interface SearchListQueryParams {
  state: SearchState;
  region?: string;
  rank?: SortType;
  bookmarks?: BookmarkItem[];
  memos?: MemoItem[];
}

interface AggregationQueryParams {
  state: SearchState;
  region?: string;
}

const getSearchReference = ({ scope, refPoint, searchBounds, searchCenter }: SearchState) => {
  if (refPoint) return refPoint;
  if (scope === 'global') return searchCenter ?? DEFAULT_MAP_CENTER;
  if (scope !== 'bounds' || !searchBounds) return null;

  return {
    lat: (searchBounds.swLat + searchBounds.neLat) / 2,
    lng: (searchBounds.swLng + searchBounds.neLng) / 2,
  };
};

export const getSearchCriteria = (state: SearchState, region?: string) => ({
  refPoint: getSearchReference(state),
  query: state.query,
  region: state.query ? region : undefined,
  ...buildScopeParams(state),
});

export const searchQueries = {
  keys: {
    all: () => ['kindergarten'] as const,
    searchList: (params: SearchListQueryParams) =>
      [
        ...searchQueries.keys.all(),
        'search-list',
        params.state.scope,
        params.state.searchedLevel,
        params.state.query,
        params.region,
        params.state.filters,
        serializeCoords(getSearchReference(params.state)),
        serializeBoundSnapshot(params.state.searchBounds),
        params.rank,
      ] as const,
    aggregation: (params: AggregationQueryParams) =>
      [
        ...searchQueries.keys.all(),
        'aggregation',
        params.state.scope,
        params.state.searchedLevel,
        params.state.query,
        params.region,
        params.state.filters,
        serializeCoords(getSearchReference(params.state)),
        serializeBoundSnapshot(params.state.searchBounds),
      ] as const,
  },

  /** 검색 리스트 조회 */
  searchList: (params: SearchListQueryParams) =>
    infiniteQueryOptions({
      queryKey: [...searchQueries.keys.searchList(params)],
      queryFn: ({ pageParam = 1 }) =>
        getKindergartenSearchList({
          ...getSearchCriteria(params.state, params.region),
          page: pageParam,
          size: 30,
          refPoint: getSearchReference(params.state)!,
          zoomLevel: params.state.zoom,
          filters: params.state.filters.length > 0 ? params.state.filters : undefined,
          rank: params.rank,
        }),
      enabled:
        isValidCoord(getSearchReference(params.state)) &&
        Number.isFinite(params.state.zoom) &&
        params.state.zoom > 0 &&
        (params.state.scope === 'bounds' ? isValidBoundsSnapshot(params.state.searchBounds) : true),
      initialPageParam: 1,
      getNextPageParam: (lastPage: { paging: { hasNext: boolean; currentPage: number } }) => {
        return lastPage.paging.hasNext ? lastPage.paging.currentPage + 1 : undefined;
      },
      select: (data) => ({
        pages: data.pages.map((page) =>
          toKindergartenList({ item: page, bookmark: params.bookmarks ?? [], memo: params.memos ?? [] })
        ),
        pageParams: data.pageParams,
      }),
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retryOnMount: false,
      refetchOnWindowFocus: false,
    }),

  /** 집계 정보 조회 */
  aggregation: (params: AggregationQueryParams) =>
    queryOptions({
      queryKey: [...searchQueries.keys.aggregation(params)],
      queryFn: () =>
        getKindergartenAggregation({
          ...getSearchCriteria(params.state, params.region),
          refPoint: getSearchReference(params.state)!,
          zoomLevel: params.state.zoom,
          filters: params.state.filters.length > 0 ? params.state.filters : undefined,
        }),
      enabled:
        isValidCoord(getSearchReference(params.state)) &&
        Number.isFinite(params.state.zoom) &&
        params.state.zoom > 0 &&
        (params.state.scope === 'bounds' ? isValidBoundsSnapshot(params.state.searchBounds) : true),
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retryOnMount: false,
      refetchOnWindowFocus: false,
    }),
};

const buildScopeParams = (s: SearchState) =>
  s.scope === 'nearby'
    ? { distance: DEFAULT_DISTANCE }
    : s.scope === 'bounds'
      ? { bounds: boundsSnapshotToBounds(s.searchBounds) ?? undefined }
      : {};
