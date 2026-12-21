'use client';

import { EmptySection } from './EmptySection';
import { EmptyResultSection } from './EmptyResultSection';
import { BookmarkedListItem, findDistanceByRefPoint } from '@features/bookmarked-list';
import { useIsListBookmarkPending, useListBookmarkToggle } from '@features/kindergarten-list';
import { useKindergartenSaveFlow } from '@features/memo';
import type { BookmarkItem } from '@entities/bookmark';
import type { ReferencePointType } from '@entities/compare';

interface FavoriteListSectionProps {
  bookmarks: BookmarkItem[];
  refPoint: ReferencePointType;
  searchQuery?: string;
  onListItemClick: (id: string) => void;
}

function FavoriteListSection({ bookmarks, refPoint, searchQuery, onListItemClick }: FavoriteListSectionProps) {
  const { toggleBookmark } = useListBookmarkToggle(true);
  const { handleSaveClick } = useKindergartenSaveFlow({
    toggleBookmark: (variables, options) => {
      toggleBookmark({ ...variables, onSuccess: options?.onSuccess });
    },
    shouldShowSavedSnackbar: false,
  });

  const handleBookmarkClick = (id: string, bookmarked: boolean) => {
    handleSaveClick(id, bookmarked);
  };

  // 검색어가 있고 필터링 결과가 없을 때
  if (searchQuery?.trim() && bookmarks.length === 0) {
    return (
      <div className='flex flex-1 px-4'>
        <EmptyResultSection searchQuery={searchQuery} />
      </div>
    );
  }

  // 북마크 목록이 비어있을 때
  if (bookmarks.length === 0) {
    return (
      <div className='flex flex-1 px-4'>
        <EmptySection />
      </div>
    );
  }

  return (
    <div className='min-h-0 flex-1 overflow-y-auto px-4'>
      <div>
        {bookmarks.map((kindergarten) => {
          const distInfo = findDistanceByRefPoint(kindergarten.distances, refPoint);
          const distanceText = distInfo?.distance || '- km';
          return (
            <SavedBookmarkRow
              key={kindergarten.id}
              kindergarten={kindergarten}
              distanceText={distanceText}
              onListItemClick={onListItemClick}
              onBookmarkClick={handleBookmarkClick}
            />
          );
        })}
      </div>
    </div>
  );
}

function SavedBookmarkRow({
  kindergarten,
  distanceText,
  onListItemClick,
  onBookmarkClick,
}: {
  kindergarten: BookmarkItem;
  distanceText: string;
  onListItemClick: (id: string) => void;
  onBookmarkClick: (id: string, bookmarked: boolean) => void;
}) {
  const isPending = useIsListBookmarkPending(String(kindergarten.id));

  return (
    <div className='py-5'>
      <BookmarkedListItem
        onClick={() => onListItemClick(kindergarten.id)}
        kindergarten={kindergarten}
        distanceText={distanceText}
        bookmarkDisabled={isPending}
        onBookmarkClick={onBookmarkClick}
      />
    </div>
  );
}

export { FavoriteListSection };
