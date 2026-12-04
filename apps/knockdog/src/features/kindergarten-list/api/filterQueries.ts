import { queryOptions } from '@tanstack/react-query';
import { getFilterResultCount, getKindergartenSearchList, isValidBounds, serializeBounds, type FilterOption } from '@entities/kindergarten';
import { serializeCoords } from '@shared/lib';
import type { Bounds, Coord } from '@shared/types';

interface FilterResultCountQueryParams {
  bounds: Bounds | null;
  filters: FilterOption[];
  keyword: string;
  refPoint: Coord | null;
  zoom: number;
  isOpen: boolean;
}

export const filterQueries = {
  keys: {
    all: () => ['kindergarten', 'filter'] as const,
    resultCount: (params: FilterResultCountQueryParams) => [
      ...filterQueries.keys.all(),
      'filter-result-count',
      serializeBounds(params.bounds),
      params.filters,
      params.keyword,
      serializeCoords(params.refPoint),
      params.zoom,
    ],
  },

  resultCount: (params: FilterResultCountQueryParams) =>
    queryOptions({
      queryKey: [...filterQueries.keys.resultCount(params)],
      queryFn: async () => {
        const { bounds, filters, keyword, refPoint, zoom } = params;
        if (keyword && bounds) {
          const result = await getKindergartenSearchList({
            bounds,
            filters,
            query: keyword,
            refPoint: refPoint ?? { lat: (bounds.sw.lat + bounds.ne.lat) / 2, lng: (bounds.sw.lng + bounds.ne.lng) / 2 },
            zoomLevel: zoom,
            page: 1,
            size: 1,
          });
          return result.schoolResult.totalCount;
        }
        const result = await getFilterResultCount({
          bounds: params.bounds,
          filters: params.filters,
        });
        return result.totalCount;
      },
      enabled: params.isOpen && isValidBounds(params.bounds),
    }),
};
