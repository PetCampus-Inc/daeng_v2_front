import { type InfiniteData, keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSearchMachine } from './useSearchMachine';

import { searchQueries } from '../api/searchQueries';
import { useListOptionsUrlState } from '@features/kindergarten-list';
import { useUserStore } from '@entities/user';
import { type KindergartenListItem, type KindergartenSearchListDto, toKindergartenList } from '@entities/kindergarten';
import { bookmarkQueries } from '@entities/bookmark';
import { tokenUtils } from '@shared/utils';
import { memoQueries } from '@entities/memo';

export function useSearchListQuery(isSavedMode = false) {
  const { searchState } = useSearchMachine();
  const region = useSearchParams().get('region') ?? undefined;
  const { rank } = useListOptionsUrlState();
  const user = useUserStore((s) => s.user);
  const isLoggedIn = !!user || tokenUtils.hasAccessToken();

  const bookmarksQuery = useQuery({
    ...bookmarkQueries.list(),
    enabled: isLoggedIn,
  });

  const memoListQuery = useQuery({
    ...memoQueries.list(),
    enabled: isLoggedIn,
  });

  const searchListOptions = searchQueries.searchList({
    state: searchState,
    region,
    rank,
    bookmarks: isLoggedIn ? bookmarksQuery.data : [],
    memos: isLoggedIn ? memoListQuery.data?.memos : [],
  });

  const select = useCallback(
    (data: InfiniteData<KindergartenSearchListDto>) => ({
      pages: data.pages.map((page) =>
        toKindergartenList({
          item: page,
          bookmark: isLoggedIn ? (bookmarksQuery.data ?? []) : [],
          memo: isLoggedIn ? (memoListQuery.data?.memos ?? []) : [],
        })
      ),
      pageParams: data.pageParams,
    }),
    [bookmarksQuery.data, memoListQuery.data, isLoggedIn]
  );

  const searchListQuery = useInfiniteQuery({
    ...searchListOptions,
    select,
    enabled: !isSavedMode && searchListOptions.enabled && (!isLoggedIn || !bookmarksQuery.isLoading),
    placeholderData: keepPreviousData,
  });

  const listData = searchListQuery.data;

  const { searchList, exact } = useMemo(() => {
    if (!listData) {
      return {
        searchList: [] as KindergartenListItem[],
        exact: null,
        listWithoutExact: [] as KindergartenListItem[],
      };
    }
    const allList = listData.pages.flatMap((page) => page.schoolResult.list);
    const pageWithExact = listData.pages.find((page) => page.schoolResult.exact);
    const exactItem = pageWithExact?.schoolResult.exact ?? null;
    return { searchList: allList, exact: exactItem };
  }, [listData]);

  return {
    bookmarks: isLoggedIn ? bookmarksQuery.data : undefined,
    memos: isLoggedIn ? memoListQuery.data?.memos : undefined,
    listQuery: searchListQuery,
    searchListQueryKey: searchListOptions.queryKey,
    searchList,
    exact,
    isLoading: searchListQuery.isLoading,
    isFetching: searchListQuery.isFetching,
  };
}

export function useAggregationQuery(enabled = true) {
  const { searchState } = useSearchMachine();

  const region = useSearchParams().get('region') ?? undefined;
  const options = searchQueries.aggregation({ state: searchState, region });
  const { data, dataUpdatedAt, isLoading, isFetching } = useQuery({ ...options, enabled: enabled && options.enabled });

  const aggregation = useMemo(() => {
    if (!data?.aggregations) return [];
    const { sidoAggregations, sigunAggregations } = data.aggregations;
    return sigunAggregations || sidoAggregations || [];
  }, [data]);

  const geoBounds = useMemo(() => {
    return data?.bounds || null;
  }, [data]);

  return {
    aggregation,
    geoBounds,
    dataUpdatedAt,
    isLoading,
    isFetching,
  };
}
