import { queryOptions } from '@tanstack/react-query';
import { getFilterResultCount } from '@entities/kindergarten';
import { serializeSearchCriteria, type KindergartenSearchCriteria } from '@entities/kindergarten/lib/serialize';

export const filterQueries = {
  keys: {
    all: () => ['kindergarten', 'filter'] as const,
    resultCount: (criteria: KindergartenSearchCriteria) =>
      [...filterQueries.keys.all(), 'filter-result-count', serializeSearchCriteria(criteria)] as const,
  },
  resultCount: (criteria: KindergartenSearchCriteria, isOpen: boolean) => {
    const { bounds, refPoint } = serializeSearchCriteria(criteria);
    return queryOptions({
      queryKey: filterQueries.keys.resultCount(criteria),
      queryFn: async () => (await getFilterResultCount(criteria)).totalCount,
      enabled: isOpen && !!(bounds || refPoint),
    });
  },
};
