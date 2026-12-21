'use client';

import { useMemo } from 'react';

import { formatOwnerKindergartenNewsDetailPublishedAt } from '@views/owner-kindergarten-news-page/lib/formatOwnerKindergartenNewsPublishedAt';

import { useOwnerHomeQuery } from '@entities/owner-home';
import { useSchoolNewsSearchSource } from '@entities/school-news';
import { useUserStore } from '@entities/user';
import { useDebounced } from '@shared/lib/react';

const SEARCH_DEBOUNCE_MS = 300;

interface OwnerKindergartenNewsSearchResultView {
  id: string;
  title: string;
  body: string;
  publishedAtLabel: string;
  thumbnailUrl: string | null;
}

/**
 * 원장 소식 검색
 * - GET /schools/{schoolId}/news/search
 * - 제목/본문 통합 검색, 최신 등록순
 */
function useOwnerKindergartenNewsSearch(query: string) {
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebounced(trimmedQuery, SEARCH_DEBOUNCE_MS);
  const isDebouncing = trimmedQuery !== debouncedQuery;
  const userId = useUserStore((state) => state.user?.userId);
  const { data: ownerHome, isPending: isHomePending } = useOwnerHomeQuery({ userId });
  const schoolId = ownerHome?.school.schoolId ?? null;
  const searchQuery = useSchoolNewsSearchSource(schoolId, isDebouncing ? '' : debouncedQuery);
  const { items, isSearching } = searchQuery;

  const results = useMemo((): OwnerKindergartenNewsSearchResultView[] => {
    if (!trimmedQuery || isDebouncing) return [];

    return items.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      publishedAtLabel: formatOwnerKindergartenNewsDetailPublishedAt(new Date(item.publishedAt)),
      thumbnailUrl: item.thumbnailUrl,
    }));
  }, [isDebouncing, items, trimmedQuery]);

  return {
    query: trimmedQuery,
    results,
    hasQuery: trimmedQuery.length > 0,
    hasResults: results.length > 0,
    isError: !isDebouncing && searchQuery.isError,
    isFetching: searchQuery.isFetching,
    isFetchNextPageError: searchQuery.isFetchNextPageError,
    refetch: searchQuery.refetch,
    fetchNextPage: searchQuery.fetchNextPage,
    isSearching: trimmedQuery.length > 0 && (isDebouncing || isHomePending || isSearching),
  };
}

export { useOwnerKindergartenNewsSearch };
export type { OwnerKindergartenNewsSearchResultView };
