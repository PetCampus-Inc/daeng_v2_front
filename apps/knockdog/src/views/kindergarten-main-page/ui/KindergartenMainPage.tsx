import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { overlay } from 'overlay-kit';
import { Chip, Float, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useQueryClient } from '@tanstack/react-query';
import {
  CurrentLocationDisplayFAB,
  CurrentLocationFAB,
  ListFAB,
  MapView,
  ResearchFAB,
  DisplayFilterProvider,
  useDisplayFilterContext,
  useFilteredSearchList,
  groupKindergartenPins,
} from '@features/kindergarten-map';
import { RequiredTermsConsentSheetHost } from '@features/required-terms-consent';
import {
  FilterBottomSheet,
  KindergartenItemSheet,
  KindergartenList,
  KindergartenListSheet,
  SearchHeader,
} from '@features/kindergarten-list';
import { SearchStateProvider, useSearchMachine } from '@features/kindergarten-map/model/useSearchMachine';
import { getRegionLevel } from '@features/kindergarten-map/lib/markers';
import type { BoundsSnapshot } from '@features/kindergarten-map/lib/searchMachine';
import { boundsSnapshotToBounds, toBoundsSnapshot } from '@features/kindergarten-map/lib/bounds';
import type { FilterCategory, KindergartenListItem } from '@entities/kindergarten';
import { getLocationPermission, isEqualCoord, requestLocationPermission, useBottomSheetSnapIndex } from '@shared/lib';
import { useBasePointType } from '@shared/store';
import { useNativeBackToClose } from '@shared/lib/bridge';

export default function KindergartenMainPage() {
  return (
    <SearchStateProvider>
      <DisplayFilterProvider>
        <KindergartenMainPageContent />
      </DisplayFilterProvider>
    </SearchStateProvider>
  );
}

type MapSheet =
  | { type: 'address'; key: string }
  | { type: 'detail'; item: KindergartenListItem };

function KindergartenMainPageContent() {
  const [mapSheet, setMapSheet] = useState<MapSheet | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const mapRef = useRef<naver.maps.Map | null>(null);
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { liveState, committedState, searchState, dispatch } = useSearchMachine();
  const { isOnlyBookmarked, isOnlyMemoed, isOnlyVerified, toggleBookmarked, toggleMemoed, toggleVerified } =
    useDisplayFilterContext();

  const { searchList, exact, isFilterActive } = useFilteredSearchList();
  const pinGroups = useMemo(() => groupKindergartenPins(searchList, exact), [searchList, exact]);
  const addressGroup =
    mapSheet?.type === 'address' ? pinGroups.find(({ key, items }) => key === mapSheet.key && items.length > 1) : null;
  const detailItem = mapSheet?.type === 'detail' ? mapSheet.item : null;
  if (mapSheet?.type === 'address' && !addressGroup) setMapSheet(null);
  const { isFullExtended, setSnapIndex } = useBottomSheetSnapIndex();
  const { selectedBaseType } = useBasePointType();

  const closeAddressGroup = () => {
    setMapSheet(null);
    setSnapIndex(0);
  };
  useNativeBackToClose(!!addressGroup, closeAddressGroup);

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

    if (committedState.searchCenter && liveState.center) {
      return !isEqualCoord(committedState.searchCenter, liveState.center);
    }

    return false;
  }, [liveState, committedState.searchCenter, searchState.zoom]);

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
    setMapSheet({ type: 'detail', item });
  };

  const handleOpenAddressGroup = (key: string) => {
    setSelectedMarkerId(null);
    setMapSheet({ type: 'address', key });
    setSnapIndex(1);
  };

  const handleOpenFilter = (category: FilterCategory) => {
    overlay.open(({ isOpen, close }) => (
      <FilterBottomSheet
        isOpen={isOpen}
        close={close}
        bounds={boundsSnapshotToBounds(liveState.viewportBounds)}
        initialFilters={committedState.filters}
        initialCategory={category}
        onApply={(newFilters) => {
          if (newFilters.length > 0) {
            dispatch({ type: 'FILTERS_CHANGED', filters: newFilters });
          } else {
            dispatch({ type: 'CLEAR_FILTERS' });
          }
        }}
      />
    ));
  };

  return (
    <>
      <MapView
        ref={mapRef}
        exact={exact}
        pinGroups={pinGroups}
        isFilterActive={isFilterActive}
        selectedMarkerId={selectedMarkerId}
        onOpenCard={handleOpenCard}
        onOpenAddressGroup={handleOpenAddressGroup}
        onMapClick={addressGroup ? closeAddressGroup : undefined}
      />

      {committedState.query.trim().length > 0 ? (
        <SearchHeader query={committedState.query} />
      ) : (
        <div
          className={cn(
            `absolute top-0 right-0 left-0 z-50 pt-(--safe-area-inset-top,0px) ${
              isFullExtended ? 'bg-fill-secondary-0' : ''
            }`
          )}
        >
          <div className='px-x4 flex h-16 w-full items-center transition-colors ease-out'>
            <Link href={`/search${searchParams?.toString() ? `?${searchParams.toString()}` : ''}`} className='w-full'>
              <div className='radius-r2 border-line-600 bg-fill-secondary-0 px-x4 flex h-12 items-center border'>
                <Icon icon='Search' className='size-x6 text-fill-secondary-700 mr-x2' />
                <div role='button' aria-label='검색창 열기' className='text-text-tertiary body1-regular flex-1'>
                  업체 또는 주소를 검색하세요
                </div>
              </div>
            </Link>
          </div>
        </div>
      )}

      <div className='px-x4 gap-x2 absolute top-[calc(var(--top-bar-height)+var(--safe-area-inset-top,0px))] flex w-full items-center'>
        <Chip.Toggle variant='outline' checked={isOnlyVerified} onChange={toggleVerified}>
          <Chip.PrefixIcon>
            <Icon icon='Verified' className='size-x5' />
          </Chip.PrefixIcon>
          <Chip.Label>똑독 인증</Chip.Label>
        </Chip.Toggle>
        <Chip.Toggle variant='outline' checked={isOnlyMemoed} onChange={toggleMemoed}>
          <Chip.PrefixIcon>
            <Icon icon='Note' className='size-x4' />
          </Chip.PrefixIcon>
          <Chip.Label>메모</Chip.Label>
        </Chip.Toggle>
        <Chip.Toggle variant='outline' checked={isOnlyBookmarked} onChange={toggleBookmarked}>
          <Chip.PrefixIcon>
            <Icon icon='BookmarkFill' className='size-x4' />
          </Chip.PrefixIcon>
          <Chip.Label>북마크</Chip.Label>
        </Chip.Toggle>
      </div>

      <KindergartenListSheet
        addressGroupCount={addressGroup?.items.length}
        hidden={!!detailItem}
        onCollapse={addressGroup ? () => setMapSheet(null) : undefined}
        fabSlot={
          <div className='px-x4 absolute -top-[50px] flex w-full items-center justify-center'>
            <Float placement='top-start' offsetX='x4'>
              <CurrentLocationFAB onPermissionDenied={() => setSnapIndex(2)} />
            </Float>
            {shouldShowRefresh && <ResearchFAB onClick={handleRefresh} />}
            <div className={shouldShowRefresh ? 'hidden' : 'block'}>
              <CurrentLocationDisplayFAB />
            </div>
            <Float placement='top-end' offsetX='x4'>
              <ListFAB
                onClick={() => {
                  setMapSheet(null);
                  setSnapIndex(2);
                }}
              />
            </Float>
          </div>
        }
      >
        <KindergartenList
          onOpenFilter={(category) => {
            if (addressGroup) closeAddressGroup();
            handleOpenFilter(category);
          }}
          onClearFilters={() => {
            if (addressGroup) closeAddressGroup();
            dispatch({ type: 'CLEAR_FILTERS' });
          }}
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
          region={searchParams?.get('region')}
        />
      </KindergartenListSheet>

      {detailItem && (
        <KindergartenItemSheet
          key={detailItem.id}
          {...detailItem}
          isOpen
          onClose={() => setMapSheet(null)}
          position={{ lng: committedState.refPoint?.lng ?? 0, lat: committedState.refPoint?.lat ?? 0 }}
        />
      )}

      <RequiredTermsConsentSheetHost />
    </>
  );
}
