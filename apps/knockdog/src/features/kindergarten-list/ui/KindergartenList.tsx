import { Fragment, useEffect, useRef, useState } from 'react';
import { Float, FloatingActionButton, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useDisplayFilterContext, useFilteredSearchList, useSearchMachine } from '@features/kindergarten-map';
import { useKindergartenSaveFlow } from '@features/memo';
import { FILTER_OPTIONS, type FilterOption, type KindergartenListItem as KindergartenResult } from '@entities/kindergarten';
import { LocationPermissionError, useBottomSheetSnapIndex, useGeolocationQuery } from '@shared/lib';
import { DelayedLoadingSpinner, LoadingSpinner } from '@shared/ui/loading-spinner';

import { useFabExtension } from '../model/useFabExtension';
import { useListBookmarkToggle } from '../model/useListBookmarkToggle';
import { KindergartenListItem } from './KindergartenListItem';
import { SortSelect } from './SortSelect';
import { FilterChip } from './FilterChip';
import { PermissionSection } from './PermissionSection';
import { NoSearchResultSection } from './NoSearchResultSection';
import { NearByRecommendBanner } from './NearByRecommendBanner';

const QUICK_FILTERS = [
  { option: 'DAYCARE', label: FILTER_OPTIONS.DAYCARE },
  { option: 'HOTEL', label: FILTER_OPTIONS.HOTEL },
  { option: 'SMALL_DOG_ONLY', label: '소형견' },
  { option: 'MEDIUM_LARGE_DOG_ONLY', label: '중대형견' },
  { option: 'STAY_24H', label: FILTER_OPTIONS.STAY_24H },
  { option: 'WEEKEND_OPEN', label: FILTER_OPTIONS.WEEKEND_OPEN },
  { option: 'PICKDROP', label: FILTER_OPTIONS.PICKDROP },
  { option: 'OPEN_NOW', label: FILTER_OPTIONS.OPEN_NOW },
] as const;

interface KindergartenListProps {
  searchResult?: boolean;
  onOpenFilter: () => void;
  selectedFilters: FilterOption[];
  onToggleFilter: (option: FilterOption) => void;
  addressGroup?: {
    items: KindergartenResult[];
    onSelect: (item: KindergartenResult) => void;
  };
}

export function KindergartenList({ searchResult = false, onOpenFilter, onToggleFilter, selectedFilters, addressGroup }: KindergartenListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const filterDragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    hasDragged: boolean;
  } | null>(null);
  const suppressFilterClickRef = useRef(false);

  const [hasScrolledFilters, setHasScrolledFilters] = useState(false);
  const { isFullExtended, snapIndex, setSnapIndex } = useBottomSheetSnapIndex();
  const { committedState } = useSearchMachine();
  const { isFabExtended, sentinelRef } = useFabExtension();

  const { isOnlyBookmarked, isOnlyMemoed, isOnlyVerified, toggleMemoed, toggleVerified } = useDisplayFilterContext();
  const { listQuery, searchList, exact, totalCount } = useFilteredSearchList();
  const { toggleBookmark } = useListBookmarkToggle();
  const { handleSaveClick } = useKindergartenSaveFlow({ toggleBookmark, shouldShowSavedSnackbar: false });

  const { fetchNextPage, hasNextPage, isFetchingNextPage } = listQuery;

  const handleFilterPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;

    filterDragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      hasDragged: false,
    };
  };

  const handleFilterPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = filterDragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) return;

    const distance = event.clientX - dragState.startX;
    if (!dragState.hasDragged) {
      if (Math.abs(distance) <= 4) return;

      dragState.hasDragged = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    event.preventDefault();
    event.currentTarget.scrollLeft = dragState.startScrollLeft - distance;
  };

  const handleFilterPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragState = filterDragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    filterDragStateRef.current = null;
    if (!dragState.hasDragged) return;

    suppressFilterClickRef.current = true;
    window.setTimeout(() => {
      suppressFilterClickRef.current = false;
    }, 0);
  };

  const { error: locationError } = useGeolocationQuery({ enabled: false });
  const isPermissionDenied = locationError instanceof LocationPermissionError;
  const isMapSearch = committedState.scope === 'bounds';
  const hasFilters = selectedFilters.length > 0;
  const isEmpty =
    (isMapSearch || hasFilters || searchResult) && !addressGroup && !isOnlyBookmarked && listQuery.isSuccess &&
    !listQuery.isPlaceholderData && !listQuery.isFetching && !hasNextPage && totalCount === 0;

  useEffect(() => {
    if (isEmpty) void setSnapIndex(2);
  }, [isEmpty, setSnapIndex]);

  /** 저장은 바로 하고, 저장 해제는 확인 모달(C-05)을 거친다 */
  const handleBookmarkClick = (id: string, bookmarked: boolean) => {
    handleSaveClick(id, bookmarked);
  };

  useEffect(() => {
    if (addressGroup) return;
    if (snapIndex === 0) return;
    const root = containerRef.current;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (!hasNextPage || isFetchingNextPage) return;
        fetchNextPage();
      },
      {
        root,
        rootMargin: '0px 0px 30% 0px',
        threshold: 0,
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressGroup, hasNextPage, isFetchingNextPage, snapIndex, isOnlyBookmarked]);

  return (
    <>
      <main
        id={addressGroup ? undefined : 'test-id'}
        ref={containerRef}
        className={cn(
          'relative flex h-full w-full flex-col',
          snapIndex > 0 ? 'min-h-0 overflow-y-auto' : 'min-h-full overflow-hidden'
        )}
      >
        {/* 스크롤 감지용 sentinel 요소 */}
        <div ref={sentinelRef} className='pointer-events-none absolute top-0 h-1 w-full' aria-hidden='true' />

        {/* 헤더 영역  */}
        <div className='bg-bg-0 sticky top-0 z-30 shrink-0'>
          <div className='border-line-200 pl-x4 flex h-[52px] w-full items-center border-b'>
            <FilterChip
              variant='status'
              type='button'
              aria-label={selectedFilters.length ? `상세 필터, 조건 ${selectedFilters.length}개 선택됨` : '상세 필터'}
              activated={selectedFilters.length > 0}
              className={cn('shrink-0 justify-center', selectedFilters.length ? 'gap-x1' : 'h-8 w-10 px-0')}
              onClick={() => onOpenFilter()}
            >
              <Icon icon='Filter' className={cn('size-x4', !selectedFilters.length && 'text-text-secondary')} />
              {selectedFilters.length > 0 && <span>{selectedFilters.length}</span>}
            </FilterChip>
            <div className='py-x2 relative flex min-w-0 flex-1 items-center'>
              {/* 스크롤 영역 */}
              <div
                className='scrollbar-hide flex-1 cursor-grab touch-pan-x overflow-x-auto select-none active:cursor-grabbing'
                data-vaul-no-drag
                onScroll={(event) => setHasScrolledFilters(event.currentTarget.scrollLeft > 0)}
                onPointerDown={handleFilterPointerDown}
                onPointerMove={handleFilterPointerMove}
                onPointerUp={handleFilterPointerEnd}
                onPointerCancel={handleFilterPointerEnd}
                onClickCapture={(event) => {
                  if (!suppressFilterClickRef.current) return;

                  event.preventDefault();
                  event.stopPropagation();
                }}
              >
                <div className='gap-x1 pl-x2 pr-x4 inline-flex items-center whitespace-nowrap'>
                  {QUICK_FILTERS.map(({ option, label }) => {
                      const isSelected = option != null && selectedFilters.includes(option);
                    return (
                      <FilterChip
                        variant='status'
                        key={label}
                        activated={isSelected}
                        aria-pressed={isSelected}
                        type='button'
                        disabled={!option}
                        className='disabled:opacity-60'
                        onClick={() => option && onToggleFilter(option)}
                      >
                        {label}
                      </FilterChip>
                    );
                  })}
                  <FilterChip variant='status' type='button' activated={isOnlyVerified} aria-pressed={isOnlyVerified} onClick={toggleVerified}>
                    똑독 인증
                  </FilterChip>
                  <FilterChip variant='status' type='button' activated={isOnlyMemoed} aria-pressed={isOnlyMemoed} onClick={toggleMemoed}>
                    메모
                  </FilterChip>
                </div>
              </div>
              {hasScrolledFilters && (
                <div aria-hidden='true' className='from-bg-0 pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r to-transparent' />
              )}
            </div>
          </div>
        </div>

        {/* 컨텐츠 영역 */}
        {addressGroup ? (
          <div className='px-x4 flex-1'>
            <div className='bg-bg-0 pt-x3 body2-semibold text-primitive-neutral-500'>
              이 건물 유치원 {addressGroup.items.length}곳
            </div>
            {addressGroup.items.map((item) => (
              <Fragment key={item.id}>
                <KindergartenListItem
                  {...item}
                  dist={committedState.refPoint ? item.dist : ''}
                  onBookmarkClick={handleBookmarkClick}
                  onSelect={() => addressGroup.onSelect(item)}
                />
                <hr className='border-line-100' />
              </Fragment>
            ))}
          </div>
        ) : isEmpty ? (
          <NoSearchResultSection mapArea={isMapSearch && !searchResult} filtered={hasFilters} searchResult={searchResult} />
        ) : isPermissionDenied && !isOnlyBookmarked && !isMapSearch && !searchResult ? (
          <PermissionSection />
        ) : listQuery.isLoading && searchList.length === 0 && !exact ? (
          <DelayedLoadingSpinner isLoading={listQuery.isLoading} layout='content' className='min-h-[240px]' />
        ) : isOnlyBookmarked && totalCount === 0 && !hasNextPage ? (
          <p className='body2-regular text-text-secondary px-x4 py-x6 text-center'>이 검색 범위에 저장한 유치원이 없어요.</p>
        ) : totalCount === 0 && !listQuery.isLoading && !hasNextPage ? (
          <NoSearchResultSection />
        ) : (
          <div className='px-x4 flex-1'>
            <div className='pl-x2 flex h-[52px] items-center justify-between'>
              <div className='body2-medium text-text-secondary'>{isOnlyBookmarked ? '저장한 유치원 ' : '총 '}{totalCount}곳</div>
              <SortSelect />
            </div>

            {exact && (
              <>
                <KindergartenListItem {...exact} dist={committedState.refPoint ? exact.dist : ''} onBookmarkClick={handleBookmarkClick} />
                <NearByRecommendBanner title={exact.title} />
              </>
            )}
            {searchList.map((item) => (
              <Fragment key={item.id}>
                <KindergartenListItem {...item} dist={committedState.refPoint ? item.dist : ''} onBookmarkClick={handleBookmarkClick} />
                <hr className='border-line-100' />
              </Fragment>
            ))}
          </div>
        )}
        {!addressGroup && isFetchingNextPage ? (
          <div className='flex justify-center py-4'>
            <LoadingSpinner layout='inline' />
          </div>
        ) : null}
        {!addressGroup && <div ref={loadMoreRef} aria-hidden='true' className='h-4' />}
      </main>

      {searchResult && isFullExtended && !isEmpty && (
        <Float placement='bottom-center' offsetX={0} zIndex={50} style={{ bottom: '24px' }}>
          <FloatingActionButton
            className='h-9'
            iconClassName='size-[18px]'
            variant='neutralLight'
            label='지도보기'
            icon='Map'
            onClick={() => setSnapIndex(0)}
          />
        </Float>
      )}

      {isFullExtended && !addressGroup && !isFabExtended && (
        <Float placement='bottom-end' offsetX='x4' zIndex={50} style={{ bottom: '28px' }}>
          <FloatingActionButton
            className='h-12 min-w-12 max-w-12 shadow-[0_2px_6px_#0000001f]'
            iconClassName='size-[26px] text-text-tertiary'
            variant='neutralLight'
            label='맨 위로'
            icon='ChevronTop'
            onClick={() => containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            extended={false}
          />
        </Float>
      )}
    </>
  );
}
