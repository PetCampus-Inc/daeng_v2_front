import { Fragment, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { ActionButton, Switch } from '@knockdog/ui';
import { bookmarkQueries, type BookmarkItem } from '@entities/bookmark';
import { serializeCategories, type CTag } from '@entities/compare';
import { createKindergartenMainQueryOptions, toKindergartenMain } from '@entities/kindergarten';
import { memoQueries, type MemoItem } from '@entities/memo';
import { useUserStore } from '@entities/user';
import { findDistanceByRefPoint } from '@features/bookmarked-list';
import { useKindergartenSaveFlow } from '@features/memo';
import { isValidCoord, useBottomSheetSnapIndex } from '@shared/lib';
import type { Coord } from '@shared/types';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';

import { useListBookmarkToggle } from '../model/useListBookmarkToggle';
import { KindergartenListItem } from './KindergartenListItem';

interface SavedKindergartensProps {
  referencePoint: Coord | null;
  onCompare: () => void;
}

const SavedKindergartens = ({ referencePoint, onCompare }: SavedKindergartensProps) => {
  const { isCollapsed } = useBottomSheetSnapIndex();
  const [isMemoOnly, setIsMemoOnly] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { data: bookmarks = [], isPending, isError } = useQuery(bookmarkQueries.list());
  const { data: memoData } = useQuery(memoQueries.list());
  const { toggleBookmark } = useListBookmarkToggle(true);
  const { handleSaveClick } = useKindergartenSaveFlow({
    // 저장 해제 확인(C-05)을 거친 뒤에만 부르며, 해제 후 목록이 줄어도 스크롤 위치를 유지한다
    toggleBookmark: (variables, options) => {
      const scrollTop = scrollRef.current?.scrollTop;
      toggleBookmark({
        ...variables,
        onSuccess: options?.onSuccess,
        onRestored: () => {
          if (scrollTop == null) return;
          requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollTop }));
        },
      });
    },
    shouldShowSavedSnackbar: false,
  });

  const memos = new Map(memoData?.memos.map((memo) => [String(memo.shopId), memo]));
  const visibleBookmarks = isMemoOnly ? bookmarks.filter((item) => item.memoAt || memos.has(String(item.id))) : bookmarks;
  const hasBookmarks = bookmarks.length > 0;
  const hasNoMemos = hasBookmarks && isMemoOnly;

  const handleBookmarkClick = (id: string, bookmarked: boolean) => {
    handleSaveClick(id, bookmarked);
  };

  return (
    <div className='bg-bg-0 flex h-full min-h-0 flex-col'>
      <div className='px-x4 flex h-[54px] shrink-0 items-center justify-between gap-x2'>
        <h2 className='h3-extrabold text-text-primary'>저장한 유치원{hasBookmarks && ` ${bookmarks.length.toLocaleString()}`}</h2>
        {bookmarks.length >= 2 && (
          <ActionButton
            variant='tertiaryFill'
            size='medium'
            className='mr-x1 label-semibold text-text-primary rounded-full! h-[42px] w-fit shrink-0 gap-x1 px-[14.12px] py-x2 tracking-[-0.14px]'
            onClick={onCompare}
          >
            <Image src='/images/saved-compare.svg' alt='' width={18} height={18} className='shrink-0' unoptimized />
            비교하기
          </ActionButton>
        )}
      </div>

      {!isCollapsed && (
        <>
          {hasBookmarks && (
            <div className='px-x4 gap-x2 flex h-[50px] shrink-0 items-center'>
              <Switch size='sm' aria-label='메모 있는 곳만' pressed={isMemoOnly} onPressedChange={setIsMemoOnly} />
              <span className='body2-regular text-text-secondary'>메모 있는 곳만</span>
            </div>
          )}

          {isPending ? (
            <DelayedLoadingSpinner isLoading layout='content' />
          ) : isError && !hasBookmarks ? (
            <p role='status' className='text-text-secondary body2-regular p-x4 text-center'>저장 목록을 불러오지 못했어요.</p>
          ) : visibleBookmarks.length === 0 ? (
            <div className='px-x4 gap-x1 flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto text-center'>
              <div className='relative size-[190px] shrink-0' aria-hidden='true'>
                {hasNoMemos ? (
                  <img src='/images/saved-no-memo.svg' alt='' className='absolute -left-px top-4 max-w-none' />
                ) : (
                  <img src='/images/nearby-no-results.svg' alt='' className='absolute -left-[10.45px] top-[13px] max-w-none' />
                )}
              </div>
              <p className='h3-extrabold text-text-primary'>
                {hasNoMemos ? '메모를 작성한 유치원이 없어요' : '저장한 유치원이 없어요'}
              </p>
              <p className='body1-regular text-text-tertiary'>
                {hasNoMemos ? '전체 목록을 확인하세요.' : '관심 있는 유치원을 저장해 보세요.'}
              </p>
            </div>
          ) : (
            <div ref={scrollRef} className='px-x4 min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]'>
              {visibleBookmarks.map((bookmark) => {
                const id = String(bookmark.id);
                const memo = memos.get(id);
                return (
                  <Fragment key={id}>
                    <SavedKindergartenCard
                      bookmark={bookmark}
                      memo={memo}
                      referencePoint={referencePoint}
                      onBookmarkClick={handleBookmarkClick}
                    />
                    <hr className='border-line-100' />
                  </Fragment>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};

interface SavedKindergartenCardProps {
  bookmark: BookmarkItem;
  memo?: MemoItem;
  referencePoint: Coord | null;
  onBookmarkClick: (id: string, bookmarked: boolean) => void;
}

const SavedKindergartenCard = ({ bookmark, memo, referencePoint, onBookmarkClick }: SavedKindergartenCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hasEnteredViewport, setHasEnteredViewport] = useState(false);
  const userId = useUserStore((state) => state.user?.userId) ?? 'guest';
  const id = String(bookmark.id);
  const coords = { lat: bookmark.lat, lng: bookmark.lng };
  const queryPoint = referencePoint ?? (isValidCoord(coords) ? coords : null);
  const { data } = useQuery({
    ...createKindergartenMainQueryOptions(id, queryPoint?.lng ?? 0, queryPoint?.lat ?? 0, userId),
    enabled: !!queryPoint && hasEnteredViewport,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    const element = cardRef.current;
    if (!element || hasEnteredViewport) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setHasEnteredViewport(true);
      observer.disconnect();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasEnteredViewport]);

  const item = data && toKindergartenMain({ item: data, bookmark: [bookmark], memo: [] });

  return (
    <div ref={cardRef}>
      <KindergartenListItem
        id={id}
        title={item?.title ?? bookmark.name}
        banner={item?.banner?.length ? item.banner : bookmark.thumbnailS3Key ? [bookmark.thumbnailS3Key] : []}
        ctg={item?.ctg ?? serializeCategories(bookmark.categories as CTag[], '·')}
        dist={(referencePoint && item?.dist) || findDistanceByRefPoint(bookmark.distances ?? [], 'HOME')?.distance || ''}
        businessStatus={item?.businessStatus}
        rating={item?.rating}
        reviewCount={item?.reviewCount ?? bookmark.reviewCount}
        verified={item?.verified}
        serviceTags={item?.serviceTags ?? bookmark.serviceTags ?? []}
        pickupType={item?.pickupType ?? 'NONE'}
        memo={memo}
        bookmarked
        savedMode
        onBookmarkClick={onBookmarkClick}
      />
    </div>
  );
};

export { SavedKindergartens };
