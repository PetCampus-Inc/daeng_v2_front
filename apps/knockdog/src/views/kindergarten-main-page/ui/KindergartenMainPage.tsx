import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { overlay } from 'overlay-kit';
import { FloatingActionButton, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useQueryClient } from '@tanstack/react-query';
import {
  CurrentLocationFAB,
  MapView,
  ListFAB,
  ResearchFAB,
  DisplayFilterProvider,
  useDisplayFilterContext,
  useFilteredSearchList,
  groupKindergartenPins,
} from '@features/kindergarten-map';
import { NeighborEntry } from '@features/dog-neighbors';
import { TermsConsentHost } from '@features/required-terms-consent';
import {
  FilterBottomSheet,
  KindergartenItemSheet,
  KindergartenList,
  KindergartenListSheet,
  SavedKindergartens,
  SearchHeader,
} from '@features/kindergarten-list';
import { SearchStateProvider, useSearchMachine } from '@features/kindergarten-map/model/useSearchMachine';
import { getRegionLevel } from '@features/kindergarten-map/lib/markers';
import { getMapCenter } from '@features/kindergarten-map/lib/map';
import {
  getFilterSearchState,
  pickSearchSnapshot,
  type BoundsSnapshot,
  type SearchSnapshot,
} from '@features/kindergarten-map/lib/searchMachine';
import { getSearchCriteria } from '@features/kindergarten-map/api/searchQueries';
import { toBoundsSnapshot } from '@features/kindergarten-map/lib/bounds';
import type { FilterOption, KindergartenListItem } from '@entities/kindergarten';
import { usePetListQuery } from '@entities/pet';
import { getLocationPermission, isEqualCoord, requestLocationPermission, useBottomSheetSnapIndex } from '@shared/lib';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { useBasePointType, useWebBottomNavStore } from '@shared/store';
import {
  openSystemSetting,
  useHideNativeTabBar,
  useNativeBackToClose,
  useNativeBackHandler,
  useNativeTabBarDim,
  useStackNavigation,
} from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import { toast } from '@shared/ui/toast';

import { WalkMissionEntry } from './WalkMissionEntry';

export default function KindergartenMainPage() {
  return (
    <SearchStateProvider>
      <DisplayFilterProvider>
        <KindergartenMainPageContent />
      </DisplayFilterProvider>
    </SearchStateProvider>
  );
}

type MapSheet = { type: 'address'; key: string } | { type: 'detail'; item: KindergartenListItem };

/** 앱 하단 탭을 숨긴 뒤 웹뷰 높이가 바뀌어 안정되기까지 기다리는 시간(ms). 이 안에 시트를 열면 시트 위치가 올라오는 도중에 다시 계산된다 */
const TAB_BAR_HIDE_SETTLE_MS = 150;

function KindergartenMainPageContent() {
  const [isPermissionDialogOpen, setIsPermissionDialogOpen] = useState(false);
  const [mapSheet, setMapSheet] = useState<MapSheet | null>(null);
  /** 앱에서 하단 탭을 먼저 숨기는 동안 열기를 기다리는 유치원 */
  const [pendingDetailItem, setPendingDetailItem] = useState<KindergartenListItem | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const mapRef = useRef<naver.maps.Map | null>(null);
  const searchParams = useSearchParams();
  const { push } = useStackNavigation();
  const regionLabel = searchParams.get('region') ? searchParams.get('query')?.trim() : undefined;
  const hasSelectedRegion = Boolean(regionLabel);
  const queryClient = useQueryClient();
  const { liveState, committedState, searchState, dispatch } = useSearchMachine();
  const { isOnlyBookmarked, toggleBookmarked } = useDisplayFilterContext();
  const isSearchResult = !isOnlyBookmarked && (searchParams.get('searchResult') === '1' || !!searchParams.get('query'));
  const isFilterBottomSheetOpen = useWebBottomNavStore((state) => state.isFilterBottomSheetOpen);
  const { data: petList } = usePetListQuery();

  const { searchList, exact, isFilterActive } = useFilteredSearchList();
  const pinGroups = useMemo(() => groupKindergartenPins(searchList, exact), [searchList, exact]);
  const addressGroup =
    mapSheet?.type === 'address' ? pinGroups.find(({ key, items }) => key === mapSheet.key && items.length > 1) : null;
  const detailItem = mapSheet?.type === 'detail' ? mapSheet.item : null;
  if (mapSheet?.type === 'address' && !addressGroup) setMapSheet(null);
  const { isCollapsed, isFullExtended, setSnapIndex } = useBottomSheetSnapIndex();
  const { selectedBaseType, setBaseType } = useBasePointType();

  useEffect(() => {
    if (selectedBaseType !== 'CURRENT') setBaseType('CURRENT');
  }, [selectedBaseType, setBaseType]);

  /** 유치원 바텀시트가 올라와 있는 동안 웹 하단 내비를 숨긴다 (앱은 useHideNativeTabBar) */
  const setMapDetailSheetOpen = useWebBottomNavStore((state) => state.setMapDetailSheetOpen);
  const isDetailSheetOpen = !!detailItem;
  useEffect(() => {
    setMapDetailSheetOpen(isDetailSheetOpen);
    return () => setMapDetailSheetOpen(false);
  }, [isDetailSheetOpen, setMapDetailSheetOpen]);

  const closeAddressGroup = () => {
    setPendingDetailItem(null);
    setMapSheet(null);
    setSnapIndex(0);
  };
  useNativeBackToClose(!!addressGroup && !isPermissionDialogOpen, closeAddressGroup);
  useNativeBackToClose(isPermissionDialogOpen, () => setIsPermissionDialogOpen(false));
  useNativeBackHandler(() => {
    setPendingDetailItem(null);
    setSnapIndex(0);
  }, !isCollapsed || !!pendingDetailItem);
  useNativeTabBarDim(isPermissionDialogOpen);
  const isNativeTabBarHidden = isSearchResult || isFilterBottomSheetOpen || !!detailItem || !!pendingDetailItem;
  useHideNativeTabBar(isNativeTabBarHidden, {
    rehideOnTabFocus: true,
  });

  // 앱에서는 하단 탭을 먼저 숨기고, 웹뷰 높이가 안정된 뒤에 시트를 연다
  useEffect(() => {
    if (!pendingDetailItem) return;
    const timerId = window.setTimeout(() => {
      setMapSheet({ type: 'detail', item: pendingDetailItem });
      setPendingDetailItem(null);
    }, TAB_BAR_HIDE_SETTLE_MS);
    return () => window.clearTimeout(timerId);
  }, [pendingDetailItem]);

  const handleSavedModeClick = () => {
    setMapSheet(null);
    setSelectedMarkerId(null);
    if (!isOnlyBookmarked) void setSnapIndex(2);
    toggleBookmarked();
  };

  /**
   * 페이지 진입시 위치 권한 확인 및 요청
   * - 현재 위치 모드일 때만 실행
   * - 권한이 미결정일 때만 자동으로 요청
   * - 권한 획득시 위치 쿼리 갱신
   */
  useEffect(() => {
    if (selectedBaseType !== 'CURRENT') return;

    const ensureLocationPermission = async () => {
      try {
        const status = await getLocationPermission();

        // 최초 권한 요청은 아직 권한을 선택하지 않은 경우에만 실행한다.
        if (status !== 'undetermined') return;

        const result = await requestLocationPermission();

        // 권한 획득 성공시 위치 쿼리 무효화하여 자동 재실행
        if (result.status === 'allowed') {
          queryClient.invalidateQueries({ queryKey: ['geolocation'] });
        }
      } catch (error) {
        // 권한 요청 실패
      }
    };

    ensureLocationPermission();
  }, [queryClient, selectedBaseType]);

  /**
   * 재검색 버튼 표시 여부
   */
  const shouldShowRefresh = useMemo(() => {
    if (!liveState.viewportBounds) return false;

    const zoomChanged = liveState.zoom !== searchState.zoom;
    if (zoomChanged) return true;

    const searchCenter = getMapCenter({ center: committedState.searchCenter ?? searchState.center });
    return !!liveState.center && !isEqualCoord(searchCenter, liveState.center);
  }, [liveState, committedState.searchCenter, searchState.center, searchState.zoom]);
  const canShowMission =
    Boolean(petList?.data?.length) && !isOnlyBookmarked && !shouldShowRefresh && !mapSheet;

  /**
   * 재검색 핸들러
   * - 현재 mapState를 스냅샷으로 저장
   * - 검색 모드를 boundary로 전환
   */
  const handleRefresh = () => {
    const bounds = mapRef.current?.getBounds();
    const viewportBounds: BoundsSnapshot | null = toBoundsSnapshot(bounds);

    dispatch({
      type: 'RESEARCH_HERE',
      viewportBounds,
      levelFromZoom: getRegionLevel(liveState.zoom),
    });
  };

  const handleOpenCard = (item: KindergartenListItem) => {
    if (addressGroup) setSnapIndex(0);
    setSelectedMarkerId(item.id);
    if (isNativeWebView()) {
      setPendingDetailItem(item);
      return;
    }
    setMapSheet({ type: 'detail', item });
  };

  const handleOpenAddressGroup = (key: string) => {
    setSelectedMarkerId(null);
    setMapSheet({ type: 'address', key });
    setSnapIndex(1);
  };

  const handleApplyFilters = (filters: FilterOption[], searchSnapshot?: SearchSnapshot) => {
    if (addressGroup) setMapSheet(null);
    dispatch({ type: 'FILTERS_CHANGED', filters, searchSnapshot });
    if (isCollapsed) void setSnapIndex(1);
  };

  const handleOpenFilter = () => {
    const baseState = { ...searchState, viewportBounds: liveState.viewportBounds };
    const region = searchParams.get('region') ?? undefined;
    const resolveFilterState = (filters: FilterOption[]) => getFilterSearchState(baseState, filters);
    overlay.open(({ isOpen, close }) => (
      <FilterBottomSheet
        isOpen={isOpen}
        close={close}
        getCriteria={(filters) => getSearchCriteria(resolveFilterState(filters), region)}
        initialFilters={committedState.filters}
        onApply={(filters) => handleApplyFilters(filters, pickSearchSnapshot(resolveFilterState(filters)))}
      />
    ));
  };

  const handleToggleFilter = (option: FilterOption) => {
    const currentFilters = committedState.filters;
    const filters = currentFilters.includes(option)
      ? currentFilters.filter((filter) => filter !== option)
      : [...currentFilters, option];
    handleApplyFilters(filters);
  };

  /** 목록 시트·유치원 바텀시트 위 16px에 붙어 같이 움직이는 플로팅 버튼들(멍이웃, 저장한 유치원, 현위치) */
  const renderFloatingButtons = (showNeighborTooltip = true) => (
    <>
      {!isSearchResult && !isOnlyBookmarked && (
        <NeighborEntry showTooltip={showNeighborTooltip} isNativeTabBarHidden={isNativeTabBarHidden} />
      )}
      <div className='gap-x4 pointer-events-auto absolute right-4 bottom-4 flex flex-col'>
        <FloatingActionButton
          icon={isOnlyBookmarked ? 'BookmarkFill' : 'BookmarkLine'}
          label='저장한 유치원'
          aria-pressed={isOnlyBookmarked}
          variant='neutralLight'
          extended={false}
          onClick={handleSavedModeClick}
          className='h-12 max-w-12 min-w-12 shadow-[0_2px_6px_#0000001f]'
          iconClassName={cn('size-[22px]', isOnlyBookmarked ? 'text-info' : 'text-fill-secondary-700')}
        />
        <CurrentLocationFAB onPermissionDenied={() => setIsPermissionDialogOpen(true)} />
      </div>
    </>
  );

  return (
    <>
      <MapView
        ref={mapRef}
        exact={exact}
        hasSelectedRegion={hasSelectedRegion}
        openExactAutomatically={!isSearchResult && !isOnlyBookmarked}
        isSavedMode={isOnlyBookmarked}
        pinGroups={pinGroups}
        isFilterActive={isFilterActive || isSearchResult}
        selectedMarkerId={selectedMarkerId}
        onOpenCard={handleOpenCard}
        onOpenAddressGroup={handleOpenAddressGroup}
        onMapClick={addressGroup ? closeAddressGroup : undefined}
      />

      {isSearchResult && isFullExtended && !detailItem && (
        <div aria-hidden='true' className='bg-bg-0 absolute inset-0 z-10' />
      )}

      {isSearchResult ? (
        <SearchHeader query={regionLabel || committedState.query} full={isFullExtended} />
      ) : (
        !isFullExtended && (
          <div className='absolute inset-x-0 top-0 z-50 pt-(--safe-area-inset-top,0px)'>
            <div className='px-x4 w-full pt-[18px]'>
              <Link
                href={`/search${searchParams?.toString() ? `?${searchParams.toString()}` : ''}`}
                aria-label='검색창 열기'
                className='block w-full'
              >
                <div className='radius-r5 border-line-100 bg-fill-secondary-0 px-x4 gap-x2 flex h-[52px] items-center border shadow-[0_2px_6px_#0000001f]'>
                  <Icon icon='Search' className='text-fill-secondary-700 size-[18px]' />
                  <div className='text-text-tertiary body1-medium flex-1'>업체 또는 주소를 검색하세요</div>
                </div>
              </Link>
              <WalkMissionEntry isVisible={canShowMission} />
            </div>
          </div>
        )
      )}

      {!isOnlyBookmarked && !isFullExtended && !detailItem && shouldShowRefresh && (
        <div className='absolute top-[calc(var(--safe-area-inset-top,0px)+86px)] left-1/2 z-40 -translate-x-1/2'>
          <ResearchFAB onClick={handleRefresh} />
        </div>
      )}

      <KindergartenListSheet
        searchResult={isSearchResult}
        addressGroupCount={addressGroup?.items.length}
        hidden={!!detailItem}
        onCollapse={addressGroup ? () => setMapSheet(null) : undefined}
        fabSlot={
          <div className='pointer-events-none absolute inset-x-0 bottom-full h-0'>
            {isCollapsed && !isOnlyBookmarked && (
              <div className='pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2'>
                <ListFAB onClick={() => setSnapIndex(2)} />
              </div>
            )}
            {renderFloatingButtons(true)}
          </div>
        }
      >
        {isOnlyBookmarked && !addressGroup ? (
          <SavedKindergartens
            referencePoint={committedState.refPoint}
            onCompare={() => void push({ pathname: '/compare-selection' })}
          />
        ) : (
          <KindergartenList
            searchResult={isSearchResult}
            onOpenFilter={handleOpenFilter}
            onToggleFilter={handleToggleFilter}
            addressGroup={
              addressGroup
                ? {
                    items: addressGroup.items,
                    onSelect: (item) => {
                      dispatch({ type: 'CENTER_CHANGED', center: item.coords });
                      handleOpenCard(item);
                    },
                  }
                : undefined
            }
            selectedFilters={committedState.filters}
          />
        )}
      </KindergartenListSheet>

      {detailItem && (
        <KindergartenItemSheet
          key={detailItem.id}
          {...detailItem}
          isOpen
          onClose={() => setMapSheet(null)}
          position={committedState.refPoint ?? detailItem.coords}
          floatingButtons={renderFloatingButtons(false)}
        />
      )}

      <ConfirmDialog
        isOpen={isPermissionDialogOpen}
        title='위치 접근 권한이 필요해요'
        description='내 주변 유치원을 찾고 거리를 확인하려면 설정에서 위치 접근을 허용해 주세요.'
        cancelLabel='닫기'
        confirmLabel='설정가기'
        onClose={() => setIsPermissionDialogOpen(false)}
        onConfirm={() => {
          setIsPermissionDialogOpen(false);
          if (isNativeWebView()) {
            openSystemSetting();
          } else {
            toast({ title: '브라우저의 사이트 설정에서 위치 접근을 허용해 주세요.' });
          }
        }}
      />

      <TermsConsentHost />
    </>
  );
}
