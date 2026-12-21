'use client';

import { useCallback, useEffect, useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import {
  parseSchoolId,
  SCHOOL_NEWS_MAX_PAGES,
  SCHOOL_NEWS_PAGE_SIZE,
  toSchoolNewsPage,
  type SchoolNewsItem,
  type SchoolNewsPage,
} from '../model/schoolNews';
import { deleteSchoolNews, getSchoolNews, getSchoolNewsSearch } from './schoolNews';
import { schoolNewsDetailQueryKey } from './useSchoolNewsDetailQuery';
import { schoolNewsPreviewQueryKey } from './useSchoolNewsPreviewQuery';

const SCHOOL_NEWS_QUERY_KEY = 'schoolNews';

const schoolNewsQueryKey = (schoolId?: number | null, size: number = SCHOOL_NEWS_PAGE_SIZE) =>
  [SCHOOL_NEWS_QUERY_KEY, schoolId, size] as const;

interface UseSchoolNewsInfiniteQueryOptions {
  schoolId?: string | number | null;
  size?: number;
  enabled?: boolean;
}

function useSchoolNewsInfiniteQuery({
  schoolId,
  size = SCHOOL_NEWS_PAGE_SIZE,
  enabled = true,
}: UseSchoolNewsInfiniteQueryOptions) {
  const parsedSchoolId = parseSchoolId(schoolId);

  return useInfiniteQuery({
    queryKey: schoolNewsQueryKey(parsedSchoolId, size),
    queryFn: async ({ pageParam }) => {
      if (parsedSchoolId == null) return { items: [], nextCursor: null, hasNext: false };

      const response = await getSchoolNews({
        schoolId: parsedSchoolId,
        cursor: pageParam,
        size,
      });

      return toSchoolNewsPage(response.data);
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: enabled && parsedSchoolId != null,
    staleTime: 0,
  });
}

function flattenSchoolNewsItems(data: InfiniteData<SchoolNewsPage> | undefined) {
  return data?.pages.flatMap((page) => page.items) ?? [];
}

function useRemoveSchoolNewsItem(schoolId?: string | number | null) {
  const queryClient = useQueryClient();
  const parsedSchoolId = parseSchoolId(schoolId);

  return useCallback(
    (newsId: string) => {
      if (parsedSchoolId == null) return;

      queryClient.setQueriesData<InfiniteData<SchoolNewsPage>>(
        { queryKey: [SCHOOL_NEWS_QUERY_KEY, parsedSchoolId] },
        (current) => {
          if (!current) return current;

          return {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== newsId),
            })),
          };
        }
      );
    },
    [parsedSchoolId, queryClient]
  );
}

function useDeleteSchoolNews(schoolId?: string | number | null) {
  const parsedSchoolId = parseSchoolId(schoolId);
  const queryClient = useQueryClient();
  const removeNewsItem = useRemoveSchoolNewsItem(schoolId);
  const mutationKey = ['deleteSchoolNews', parsedSchoolId] as const;
  const { mutateAsync } = useMutation({
    mutationKey,
    mutationFn: deleteSchoolNews,
    onSuccess: async (_data, { schoolId, newsId }) => {
      removeNewsItem(String(newsId));
      const queryCache = queryClient.getQueryCache();
      const detailQueries = queryCache.findAll({ queryKey: schoolNewsDetailQueryKey(schoolId, newsId) });
      for (const query of detailQueries) {
        if (query.getObserversCount() === 0) {
          queryCache.remove(query);
          continue;
        }

        // 화면 이동으로 상세 구독이 끝난 뒤 캐시를 제거한다.
        const unsubscribe = queryCache.subscribe((event) => {
          if (event.query !== query) return;
          if (event.type === 'removed') unsubscribe();
          if (event.type === 'observerRemoved' && query.getObserversCount() === 0) {
            unsubscribe();
            queryCache.remove(query);
          }
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: schoolNewsPreviewQueryKey(schoolId) }),
        queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_SEARCH_QUERY_KEY, schoolId] }),
      ]);
    },
  });

  return async (newsId: string) => {
    const parsedNewsId = parseSchoolId(newsId);
    if (parsedSchoolId == null || parsedNewsId == null) {
      throw new Error('소식 삭제에 필요한 id가 없습니다.');
    }

    const isDeleting = queryClient.isMutating({
      mutationKey,
      exact: true,
      predicate: (mutation) => (mutation.state.variables as { newsId: number } | undefined)?.newsId === parsedNewsId,
    });
    if (isDeleting) return false;

    await mutateAsync({ schoolId: parsedSchoolId, newsId: parsedNewsId });
    return true;
  };
}

interface UseSchoolNewsItemOptions {
  schoolId?: string | number | null;
  newsId?: string;
  enabled?: boolean;
}

function useSchoolNewsItem({ schoolId, newsId, enabled = true }: UseSchoolNewsItemOptions) {
  const query = useSchoolNewsInfiniteQuery({
    schoolId,
    enabled: enabled && Boolean(newsId),
  });
  const { data, fetchNextPage, hasNextPage, isFetching, isFetchingNextPage } = query;
  const pageCount = data?.pages.length ?? 0;
  const reachedPageCap = pageCount >= SCHOOL_NEWS_MAX_PAGES;

  const item = useMemo(() => {
    if (!newsId) return null;
    return flattenSchoolNewsItems(data).find((row) => row.id === newsId) ?? null;
  }, [data, newsId]);

  useEffect(() => {
    if (!newsId || item || reachedPageCap) return;
    if (!hasNextPage || isFetching || isFetchingNextPage) return;
    fetchNextPage().catch(() => undefined);
  }, [fetchNextPage, hasNextPage, isFetching, isFetchingNextPage, item, newsId, reachedPageCap]);

  const isResolving =
    Boolean(newsId) &&
    !item &&
    !query.isError &&
    (query.isLoading || query.isFetchingNextPage || (Boolean(query.hasNextPage) && !reachedPageCap));

  return { item, isResolving, isError: query.isError };
}

const SCHOOL_NEWS_SEARCH_QUERY_KEY = 'schoolNewsSearch';

function useSchoolNewsSearchSource(schoolId: string | number | null | undefined, keyword: string) {
  const parsedSchoolId = parseSchoolId(schoolId);
  const trimmedKeyword = keyword.trim();
  const active = parsedSchoolId != null && trimmedKeyword.length > 0;

  const query = useInfiniteQuery({
    queryKey: [SCHOOL_NEWS_SEARCH_QUERY_KEY, parsedSchoolId, trimmedKeyword, SCHOOL_NEWS_PAGE_SIZE] as const,
    queryFn: async ({ pageParam }) => {
      if (parsedSchoolId == null || !trimmedKeyword) {
        return { items: [], nextCursor: null, hasNext: false };
      }

      const response = await getSchoolNewsSearch({
        schoolId: parsedSchoolId,
        keyword: trimmedKeyword,
        cursor: pageParam,
        size: SCHOOL_NEWS_PAGE_SIZE,
      });

      return toSchoolNewsPage(response.data);
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: active,
    staleTime: 0,
  });
  const { data, fetchNextPage, hasNextPage, isFetching, isFetchingNextPage } = query;
  const pageCount = data?.pages.length ?? 0;
  const reachedPageCap = pageCount >= SCHOOL_NEWS_MAX_PAGES;

  useEffect(() => {
    if (!active || reachedPageCap) return;
    if (!hasNextPage || isFetching || isFetchingNextPage || query.isFetchNextPageError) return;
    fetchNextPage().catch(() => undefined);
  }, [active, fetchNextPage, hasNextPage, isFetching, isFetchingNextPage, query.isFetchNextPageError, reachedPageCap]);

  const items = useMemo(() => (active ? flattenSchoolNewsItems(data) : []), [active, data]);
  const isSearching =
    active &&
    (query.isLoading ||
      query.isFetchingNextPage ||
      (Boolean(query.hasNextPage) && !reachedPageCap && !query.isFetchNextPageError));

  return {
    items,
    isSearching,
    isError: query.isError,
    isFetching,
    isFetchNextPageError: query.isFetchNextPageError,
    refetch: query.refetch,
    fetchNextPage,
  };
}

export {
  SCHOOL_NEWS_QUERY_KEY,
  SCHOOL_NEWS_SEARCH_QUERY_KEY,
  schoolNewsQueryKey,
  useDeleteSchoolNews,
  useRemoveSchoolNewsItem,
  useSchoolNewsInfiniteQuery,
  useSchoolNewsItem,
  useSchoolNewsSearchSource,
};
export type { SchoolNewsItem };
