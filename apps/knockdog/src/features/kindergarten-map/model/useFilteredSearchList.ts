import { useMemo } from 'react';
import { useSearchListQuery } from './useSearchQuery';
import { useDisplayFilterContext } from './useDisplayFilterContext';
import type { KindergartenListItem } from '@entities/kindergarten';
import { CTG } from '@entities/kindergarten/config/enum';
import { isValidCoord } from '@shared/lib';

export function useFilteredSearchList() {
  const { isOnlyBookmarked, isOnlyMemoed, isOnlyVerified, isFilterActive } = useDisplayFilterContext();
  const { listQuery, searchList, exact, bookmarks, memos, ...rest } = useSearchListQuery(isOnlyBookmarked);

  const filteredData = useMemo(() => {
    if (isOnlyBookmarked) {
      const memosById = new Map(memos?.map((memo) => [String(memo.shopId), memo]));
      const savedItems = (bookmarks ?? []).flatMap((bookmark): KindergartenListItem[] => {
        const coords = { lat: bookmark.lat, lng: bookmark.lng };
        if (!isValidCoord(coords)) return [];
        const id = String(bookmark.id);
        return [{
          id,
          title: bookmark.name,
          coords,
          roadAddress: bookmark.location,
          ctg: bookmark.categories.map((code) => CTG[code as keyof typeof CTG] ?? code).join(' · '),
          banner: bookmark.thumbnailS3Key ? [bookmark.thumbnailS3Key] : [],
          bookmarked: true,
          memo: memosById.get(id),
          dist: '',
          price: bookmark.price,
          reviewCount: bookmark.reviewCount,
          operationTimes: { startTime: '', endTime: '' },
          operationStatus: 'CLOSED',
          businessStatus: { code: null, title: '', description: '' },
          serviceTags: bookmark.serviceTags ?? [],
          pickupType: 'NONE',
          phoneNumber: '',
        }];
      });
      return { filteredSearchList: savedItems, filteredExact: null, totalCount: bookmarks?.length ?? 0 };
    }

    if (!isFilterActive) {
      return {
        filteredSearchList: searchList,
        filteredExact: exact,
        totalCount: listQuery.data?.pages[0]?.schoolResult.totalCount || 0,
      };
    }

    const filterFn = (item: KindergartenListItem) => {
      if (!isOnlyMemoed && !isOnlyVerified) return true;

      return (
        (isOnlyMemoed && !!item.memo) ||
        (isOnlyVerified && !!item.verified)
      );
    };

    const filteredList = searchList.filter(filterFn);
    const filteredExactItem = exact && filterFn(exact) ? exact : null;

    const totalCount = filteredList.length + (filteredExactItem ? 1 : 0);

    return {
      filteredSearchList: filteredList,
      filteredExact: filteredExactItem,
      totalCount,
    };
  }, [searchList, exact, bookmarks, memos, isOnlyBookmarked, isOnlyMemoed, isOnlyVerified, isFilterActive, listQuery.data]);

  return {
    ...rest,
    listQuery,
    searchList: filteredData.filteredSearchList,
    exact: filteredData.filteredExact,
    totalCount: filteredData.totalCount,
    isFilterActive,
  };
}
