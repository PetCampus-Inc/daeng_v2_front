import { Fragment, useEffect, useRef } from 'react';
import {
  Float,
  FloatingActionButton,
  Icon,
  SegmentedControl,
  SegmentedControlItem,
} from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useFabExtension } from '../model/useFabExtension';
import { KindergartenListItem } from './KindergartenListItem';
import { SortSelect } from './SortSelect';
import { FilterChip } from './FilterChip';
import { PermissionSection } from './PermissionSection';
import { NoSearchResultSection } from './NoSearchResultSection';
import { NearByRecommendBanner } from './NearByRecommendBanner';
import { useListBookmarkToggle } from '../model/useListBookmarkToggle';
import { overlay } from 'overlay-kit';
import { useDisplayFilterContext, useFilteredSearchList } from '@features/kindergarten-map';
import { FILTER_OPTIONS, type FilterCategory, type FilterOption, type KindergartenListItem as KindergartenResult } from '@entities/kindergarten';
import {
  useUserStore,
  useAddUserAddressMutation,
  USER_ADDRESS_TYPE,
  USER_ADDRESS_TYPE_KR,
  type UserAddress,
  type UserAddressType,
} from '@entities/user';
import { LocationPermissionError, useBottomSheetSnapIndex } from '@shared/lib';
import { useGeolocationQuery } from '@shared/lib/geolocation/useGeolocationQuery';
import { type BasePointType, useBasePointType } from '@shared/store';
import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { route } from '@shared/constants/route';
import { toast } from '@shared/ui/toast';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner, LoadingSpinner } from '@shared/ui/loading-spinner';
import { ellipsisText, tokenUtils } from '@shared/utils';

/** 등록된 집·기타 장소가 없을 때 띄우는 확인창 문구. 앱 확인창과 웹 확인창이 같이 쓴다. */
const NO_ADDRESS_DIALOG = {
  title: '등록된 장소가 없어요',
  description: '장소를 등록하면\n가까운 유치원을 찾을 수 있어요.',
  cancelLabel: '나중에 하기',
  confirmLabel: '등록하기',
};

const QUICK_FILTERS = [
  { option: 'DAYCARE', label: FILTER_OPTIONS.DAYCARE },
  { option: 'HOTEL', label: FILTER_OPTIONS.HOTEL },
  { option: 'SMALL_DOG_ONLY', label: '소형견' },
  { option: 'MEDIUM_LARGE_DOG_ONLY', label: '중대형견' },
  { option: 'STAY_24H', label: FILTER_OPTIONS.STAY_24H },
  { option: 'OPEN_HOLIDAY', label: FILTER_OPTIONS.OPEN_HOLIDAY },
  { option: 'PICKDROP', label: FILTER_OPTIONS.PICKDROP },
  { option: 'OPEN_NOW', label: FILTER_OPTIONS.OPEN_NOW },
] as const;

interface KindergartenListProps {
  region?: string | null;
  onOpenFilter: (category?: FilterCategory) => void;
  selectedFilters: FilterOption[];
  onToggleFilter: (option: FilterOption) => void;
  onClearFilters: () => void;
  addressGroup?: {
    items: KindergartenResult[];
    onSelect: (item: KindergartenResult) => void;
  };
}

export function KindergartenList({ onOpenFilter, onToggleFilter, onClearFilters, selectedFilters, region, addressGroup }: KindergartenListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const filterDragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    hasDragged: boolean;
  } | null>(null);
  const suppressFilterClickRef = useRef(false);

  const { selectedBaseType, setBaseType } = useBasePointType();
  const { isFullExtended, snapIndex, setSnapIndex } = useBottomSheetSnapIndex();
  const { push, pushForResult } = useStackNavigation();
  const user = useUserStore((s) => s.user);
  const addAddressMutation = useAddUserAddressMutation();
  const isLoggedIn = !!user || tokenUtils.hasAccessToken();

  const hasSelectedFilters = selectedFilters.length > 0;
  const { isFabExtended, sentinelRef } = useFabExtension(containerRef);

  const { isOnlyBookmarked, isOnlyMemoed, isOnlyVerified, toggleMemoed, toggleVerified } = useDisplayFilterContext();
  const { listQuery, searchListQueryKey, searchList, exact, totalCount } = useFilteredSearchList();
  const { mutate } = useListBookmarkToggle(searchListQueryKey);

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

  // 위치 권한 에러 체크
  const { error: locationError } = useGeolocationQuery({ enabled: selectedBaseType === 'CURRENT' });
  const isPermissionDenied = selectedBaseType === 'CURRENT' && locationError instanceof LocationPermissionError;

  useEffect(() => {
    if (isPermissionDenied && isFullExtended && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [isPermissionDenied, isFullExtended]);

  const otherAlias =
    user?.addresses?.find((addr) => addr.type === USER_ADDRESS_TYPE.OTHER)?.alias ||
    USER_ADDRESS_TYPE_KR[USER_ADDRESS_TYPE.OTHER];

  const handleBasePointTypeChange = (value: string) => {
    const newType = value as BasePointType;

    // 비로그인 사용자 체크
    if (!isLoggedIn) {
      if (newType !== 'CURRENT') {
        push({ pathname: route.auth.login.root });
        return;
      }
    }

    // 집 선택 시 등록된 집 있는지 체크
    // user 스토어가 아직 hydrate되지 않아 확인 불가한 경우도 미등록으로 간주해 안내한다.
    // (조용히 무시하면 로그인 직후 탭이 응답 없는 것처럼 보인다)
    if (newType === 'HOME') {
      const hasHomeAddress = user?.addresses?.some((addr) => addr.type === USER_ADDRESS_TYPE.HOME);
      if (!hasHomeAddress) {
        handleOpenAlertDialog(USER_ADDRESS_TYPE.HOME);
        return;
      }
    }

    // 기타 선택 시 등록된 기타 주소 있는지 체크
    if (newType === 'OTHER') {
      const hasOtherAddress = user?.addresses?.some((addr) => addr.type === USER_ADDRESS_TYPE.OTHER);
      if (!hasOtherAddress) {
        handleOpenAlertDialog(USER_ADDRESS_TYPE.OTHER);
        return;
      }
    }

    setBaseType(newType);
  };

  const handleAddressRegistration = async (type: UserAddressType) => {
    let result: Omit<UserAddress, 'id'> | undefined;
    try {
      result = await pushForResult<Omit<UserAddress, 'id'>>(
        { pathname: route.register.location.add.root, query: { type } },
        600_000
      );
    } catch {
      // 등록 화면에서 저장하지 않고 뒤로 나간 경우. 에러가 아니므로 조용히 무시한다.
      return;
    }
    if (!result) return;

    try {
      await addAddressMutation.mutateAsync({ ...result, id: '0', type });
      setBaseType(type as BasePointType);
    } catch (error) {
      console.error('장소 등록 실패:', error);
      toast({
        title: '일시적 오류로 요청을 완료하지 못했어요',
        nativeTitle: '일시적 오류로 요청을 완료하지 못했어요',
      });
    }
  };

  const handleOpenAlertDialog = async (type: UserAddressType) => {
    const result = await openConfirmDialog(NO_ADDRESS_DIALOG);

    if (result.status === 'pending') return;

    if (result.status === 'resolved') {
      if (result.action === 'confirm') void handleAddressRegistration(type);
      return;
    }

    overlay.open(({ isOpen, close }) => (
      <ConfirmDialog
        {...NO_ADDRESS_DIALOG}
        isOpen={isOpen}
        onClose={close}
        onConfirm={async () => {
          close();
          await handleAddressRegistration(type);
        }}
      />
    ));
  };

  const handleBookmarkClick = (id: string, bookmarked: boolean) => {
    mutate({ id, bookmarked });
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
        <div className='bg-bg-0 sticky top-[-.5px] z-20'>
          <div className='border-line-200 px-x4 pr-0 gap-x2 flex h-[52px] w-full items-center border-b'>
            <FilterChip
              variant='status'
              type='button'
              aria-label='상세 필터'
              className='h-8 w-10 shrink-0 justify-center px-0'
              onClick={() => onOpenFilter()}
            >
              <Icon icon='Filter' className='size-x4 text-text-secondary' />
            </FilterChip>
            <div className='py-x2 flex min-w-0 flex-1 items-center'>
              {/* 스크롤 영역 */}
              <div
                className='scrollbar-hide flex-1 cursor-grab touch-pan-x overflow-x-auto select-none active:cursor-grabbing'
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
                <div className='after:w-x4 gap-x1 inline-flex items-center whitespace-nowrap after:shrink-0 after:content-[""]'>
                  {/* 선택 필터 초기화 */}
                  {hasSelectedFilters && (
                    <div className='gap-x2 flex h-9 w-[92px] shrink-0 items-center pr-x1'>
                      <FilterChip
                        variant='status'
                        activated={false}
                        type='button'
                        onClick={onClearFilters}
                        className='w-[79px] justify-center'
                      >
                        <Icon icon='Reset' className='text-text-primary size-x4' />
                        <span>초기화</span>
                      </FilterChip>
                      <div className='bg-line-200 h-[14px] w-px shrink-0' />
                    </div>
                  )}
                  {QUICK_FILTERS.map(({ option, label }) => {
                    const isSelected = selectedFilters.includes(option);
                    return (
                      <FilterChip
                        variant='status'
                        key={option}
                        activated={isSelected}
                        aria-pressed={isSelected}
                        type='button'
                        onClick={() => onToggleFilter(option)}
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
            </div>
          </div>
        </div>

          <div className='px-x4 pb-x4 pt-x2'>
            <SegmentedControl value={selectedBaseType} onValueChange={handleBasePointTypeChange}>
              <SegmentedControlItem value='CURRENT'>현 위치</SegmentedControlItem>
              <SegmentedControlItem value='HOME'>집</SegmentedControlItem>
              <SegmentedControlItem value='OTHER'>{ellipsisText(otherAlias, 8)}</SegmentedControlItem>
            </SegmentedControl>
          </div>

        {/* 컨텐츠 영역 */}
        {addressGroup ? (
          <div className='flex-1'>
            <div className='bg-bg-0 px-x4 pt-x3 body2-semibold text-primitive-neutral-500'>
              이 건물 유치원 {addressGroup.items.length}곳
            </div>
            {addressGroup.items.map((item) => (
              <Fragment key={item.id}>
                <KindergartenListItem
                  {...item}
                  onBookmarkClick={handleBookmarkClick}
                  onSelect={() => addressGroup.onSelect(item)}
                />
                <hr className='bg-line-100 text-line-100 h-2 w-full' />
              </Fragment>
            ))}
          </div>
        ) : isPermissionDenied && !isOnlyBookmarked ? (
          <PermissionSection />
        ) : listQuery.isLoading && searchList.length === 0 && !exact ? (
          <DelayedLoadingSpinner isLoading={listQuery.isLoading} layout='content' className='min-h-[240px]' />
        ) : isOnlyBookmarked && totalCount === 0 && !hasNextPage ? (
          <p className='body2-regular text-text-secondary px-x4 py-x6 text-center'>이 검색 범위에 저장한 유치원이 없어요.</p>
        ) : totalCount === 0 && !listQuery.isLoading && !hasNextPage ? (
          <NoSearchResultSection />
        ) : (
          <div className='flex-1'>
            <div className='border-line-200 px-x4 py-x2 flex h-[52px] items-center justify-between border-b'>
              <div className='body2-semibold text-text-tertiary'>{isOnlyBookmarked ? '저장한 유치원 ' : '총 '}{totalCount}개</div>
              <SortSelect />
            </div>

            {exact && (
              <>
                <KindergartenListItem {...exact} onBookmarkClick={handleBookmarkClick} />
                <NearByRecommendBanner title={exact.title} />
              </>
            )}
            {searchList.map((item) => (
              <Fragment key={item.id}>
                <KindergartenListItem {...item} banner={item.banner ?? []} onBookmarkClick={handleBookmarkClick} />
                <hr className='bg-line-100 text-line-100 h-[8px] w-full' />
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

      {/* 지도보기 FAB */}
      {isFullExtended && !addressGroup && <Float
        placement='bottom-end'
        offsetX='x4'
        zIndex={50}
        style={{
          bottom: '12px',
        }}
      >
        <FloatingActionButton
          className='max-w-[103px]'
          variant='neutralLight'
          label='지도보기'
          size='medium'
          icon='Map'
          onClick={() => setSnapIndex(0)}
          extended={isFabExtended}
        />
      </Float>}
    </>
  );
}
