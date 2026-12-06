import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Map as NaverMap, Marker } from '@knockdog/react-naver-map';

import { toBoundsSnapshot } from '../lib/bounds';
import type { KindergartenPinGroup } from '../lib/groupKindergartenPins';
import { getMapCenter, getMapZoom } from '../lib/map';
import { isAggregationZoom, isLabeledPinZoom, isPointZoom } from '../lib/markers';
import { getPinAppearance, getPinFootprint, getPinState, getVisiblePins, PIN_LAYOUTS, PIN_PRIORITY } from '../lib/pinVisibility';
import type { BoundsSnapshot } from '../lib/searchMachine';
import { useSearchMachine } from '../model/useSearchMachine';
import { useAggregationQuery } from '../model/useSearchQuery';
import { AggregationMarker } from './AggregationMarker';
import { BBoxDebug } from './BBoxDebug';
import { ExploreCurrentLocationPin, KindergartenCountPin, KindergartenPin } from './KindergartenPin';
import type { KindergartenListItem } from '@entities/kindergarten';
import { useBasePoint } from '@entities/user';
import { isEqualBounds, isEqualCoord, LocationPermissionError, useGeolocationQuery } from '@shared/lib';
import type { Coord } from '@shared/types';

interface MapViewProps {
  ref?: React.Ref<naver.maps.Map | null>;
  onMapClick?: () => void;
  pinGroups: KindergartenPinGroup[];
  exact: KindergartenListItem | null;
  isFilterActive: boolean;
  isSavedMode?: boolean;
  hasSelectedRegion?: boolean;
  openExactAutomatically?: boolean;
  selectedMarkerId: string | null;
  onOpenAddressGroup?: (key: string) => void;
  onOpenCard?: (item: KindergartenListItem) => void;
}

/** 좌표가 지금 지도 화면 안에 있는지 확인한다. 화면 범위를 아직 모르면 안에 있다고 본다. */
function isInViewport({ lat, lng }: Coord, bounds: BoundsSnapshot | null) {
  return !bounds ||
    (lat >= bounds.swLat && lat <= bounds.neLat && lng >= bounds.swLng && lng <= bounds.neLng);
}

function MapView(props: MapViewProps) {
  const { ref, pinGroups, exact, isFilterActive, isSavedMode, hasSelectedRegion, openExactAutomatically = true, selectedMarkerId, onOpenCard, onOpenAddressGroup, onMapClick } = props;

  const map = useRef<naver.maps.Map | null>(null);
  const lastGeoBoundsRef = useRef<{ swLat: number; swLng: number; neLat: number; neLng: number } | null>(null);
  const lastFittedKeyRef = useRef<string | null>(null);
  const autoFitRef = useRef(false);
  const aggNavigateRef = useRef(false);
  const exactHandledRef = useRef<string | null>(null);
  useImperativeHandle(ref, () => map.current!);

  const { coord: basePoint } = useBasePoint();
  const { data: currentLocation, error: locationError } = useGeolocationQuery();
  const { liveState: mapState, committedState, dispatch } = useSearchMachine();

  const [loadedMap, setLoadedMap] = useState<naver.maps.Map | null>(null);
  const isMapLoaded = loadedMap !== null;
  const [fontVersion, setFontVersion] = useState(0);

  useEffect(() => {
    if (!loadedMap || !document.fonts) return;
    const refreshLabelWidths = () => setFontVersion((version) => version + 1);
    document.fonts.addEventListener('loadingdone', refreshLabelWidths);
    return () => document.fonts.removeEventListener('loadingdone', refreshLabelWidths);
  }, [loadedMap]);

  const labelMeasurement = useMemo(() => {
    if (!loadedMap) return null;
    const context = document.createElement('canvas').getContext('2d');
    // 지도 요소는 앱 글꼴(SUIT)을 상속하지 않아 핀 이름은 SUIT 변수로 직접 지정한다.
    const suitFontFamily = getComputedStyle(document.documentElement).getPropertyValue('--font-suit').trim();
    const fontFamily = suitFontFamily || getComputedStyle(loadedMap.getElement()).fontFamily;
    return { context, fontFamily, fontVersion };
  }, [loadedMap, fontVersion]);

  const mapCenter = getMapCenter({ center: mapState.center, basePoint });
  const mapZoom = getMapZoom(mapState.zoom);

  // 검색 lock이 걸린 상태(scope=bounds, searchLock=1)에서는 줌과 무관하게 업체 마커만 표시한다.
  // 필터(북마크/메모)가 활성화된 상태에서도 줌과 무관하게 업체 마커를 표시한다.
  const showAggregationMarkers = !isFilterActive && committedState.searchLock !== 1 && isAggregationZoom(mapState.zoom);
  const showBusinessMarkers = isFilterActive || committedState.searchLock === 1 || isPointZoom(mapState.zoom);
  const isZoomedOut = !isLabeledPinZoom(mapState.zoom);

  const visiblePins = useMemo(() => {
    if (!showBusinessMarkers || !loadedMap || !labelMeasurement) return [];

    const projection = loadedMap.getProjection();
    const pins = pinGroups.flatMap(({ key, items, anchor }) => {
      const isGroup = items.length > 1;
      const isVisible = (item: KindergartenListItem) =>
        item.id === exact?.id || item.id === selectedMarkerId || isInViewport(item.coords, mapState.viewportBounds);
      const item = isVisible(anchor) ? anchor : items.find(isVisible);
      if (!item) return [];

      const state = items.map((entry) => getPinState(entry, selectedMarkerId)).reduce(
        (highest, next) => PIN_PRIORITY[next] < PIN_PRIORITY[highest] ? next : highest
      );
      const appearance = getPinAppearance(state, isGroup, isZoomedOut);
      const offset = projection.fromCoordToOffset(new naver.maps.LatLng(item.coords.lat, item.coords.lng));
      const { context, fontFamily } = labelMeasurement;

      return [{
        key,
        item,
        items,
        isGroup,
        state,
        appearance,
        footprint: getPinFootprint(appearance, offset, item.title, context, fontFamily),
      }];
    });
    return getVisiblePins(pins);
  }, [selectedMarkerId, exact?.id, isZoomedOut, labelMeasurement, loadedMap, mapState.viewportBounds, pinGroups, showBusinessMarkers]);

  const { aggregation, geoBounds, dataUpdatedAt } = useAggregationQuery(!isSavedMode);

  /**
   * GLOBAL 스코프에서 query/filters 변동 후 agg 응답 bounds로 1회 fitBounds.
   * 동일 SearchSnapshot(스코프/레벨/쿼리/필터)에서는 중복 실행을 막는다.
   * nearby/bounds 스코프에서는 서버 bounds로 자동 이동하지 않는다.
   * fitBounds 이후 최초 idle 이벤트에서 map 상태를 확정한다.
   */
  useEffect(() => {
    if (!isMapLoaded || !map.current || isSavedMode) return;
    if (committedState.scope !== 'global' || hasSelectedRegion) return;
    if (!geoBounds) return;

    // 이전과 동일한 bounds면 fitBounds X
    if (isEqualBounds(lastGeoBoundsRef.current, geoBounds)) return;

    // 동일 검색 조건이어도 refetch 시 fitBounds를 다시 수행한다.
    const fitKey = `global:${committedState.query}:${committedState.filters.join(',')}:${dataUpdatedAt}`;
    if (lastFittedKeyRef.current === fitKey) return;

    const bounds = new naver.maps.LatLngBounds(
      new naver.maps.LatLng(geoBounds.swLat, geoBounds.swLng),
      new naver.maps.LatLng(geoBounds.neLat, geoBounds.neLng)
    );
    autoFitRef.current = true;
    map.current.fitBounds(bounds);
    lastFittedKeyRef.current = fitKey;
    lastGeoBoundsRef.current = geoBounds;
  }, [
    dataUpdatedAt,
    dispatch,
    geoBounds,
    hasSelectedRegion,
    isMapLoaded,
    isSavedMode,
    committedState.filters,
    committedState.query,
    committedState.scope,
  ]);

  const liveSnapshotRef = useRef({
    center: mapState.center,
    zoom: mapState.zoom,
    viewportBounds: mapState.viewportBounds,
  });
  useEffect(() => {
    liveSnapshotRef.current = {
      center: mapState.center,
      zoom: mapState.zoom,
      viewportBounds: mapState.viewportBounds,
    };
  }, [mapState.center, mapState.viewportBounds, mapState.zoom]);

  const mapLiveRef = useRef<{ center: Coord | null; zoom: number; viewportBounds: BoundsSnapshot | null }>({
    center: null,
    zoom: mapZoom,
    viewportBounds: null,
  });

  const handleBoundsChanged = (bounds: naver.maps.Bounds) => {
    mapLiveRef.current.viewportBounds = toBoundsSnapshot(bounds);
  };

  const handleCenterChanged = (center: naver.maps.Coord) => {
    mapLiveRef.current.center = { lat: center.y, lng: center.x };
  };

  const handleZoomChanged = (zoom: number) => {
    mapLiveRef.current.zoom = zoom;
  };

  /**
   * 선언적 이벤트 핸들러 기반 viewportBounds 동기화:
   * - bounds/center/zoom 변경은 ref에만 저장(고빈도 이벤트 비용 최소화)
   * - 커밋(dispatch)은 idle에서만 수행(드래그/줌/프로그램 이동 모두 커버)
   */
  const handleIdle = () => {
    if (!isMapLoaded || !map.current) return;
    if (aggNavigateRef.current) return;

    const viewportBounds = mapLiveRef.current.viewportBounds ?? toBoundsSnapshot(map.current.getBounds());
    if (!viewportBounds) return;

    const centerCoord =
      mapLiveRef.current.center ??
      (() => {
        const coord = map.current!.getCenter();
        return { lat: coord.y, lng: coord.x };
      })();
    const zoom = mapLiveRef.current.zoom ?? map.current.getZoom();

    const prev = liveSnapshotRef.current;
    const hasDiff =
      zoom !== prev.zoom ||
      !isEqualCoord(centerCoord, prev.center) ||
      !isEqualBounds(viewportBounds, prev.viewportBounds);

    if (!hasDiff) return;

    if (process.env.NODE_ENV === 'development') {
      // console.warn('[MapView][debug] sync viewportBounds (idle)', { center: centerCoord, zoom, viewportBounds });
    }

    const source = autoFitRef.current ? 'auto-fit' : 'user';

    // - 일반 idle 동기화: viewportBounds만 맞추는 용도이므로 URL은 건드리지 않는다.
    // - auto-fit(fitBounds) 결과: 기존 동작과 동일하게 URL(center/zoom)도 갱신되도록 skipUrlSync를 끈다.
    dispatch(
      {
        type: 'MAP_INTERACTION_END',
        payload: {
          center: centerCoord,
          zoom,
          viewportBounds,
          source,
        },
      },
      { skipUrlSync: source !== 'auto-fit' }
    );

    // fitBounds(autoFit) 후에는 idle에서 1회만 해제
    if (autoFitRef.current) autoFitRef.current = false;
  };

  /**
   * exact 결과가 있을 때는 자동으로 선택 상태를 만들고 상세 시트를 연다.
   * // TODO: 시트 제어는 상위 컴포넌트로 위임해야함.
   */
  useEffect(() => {
    if (!exact || !openExactAutomatically) {
      exactHandledRef.current = null;
      return;
    }
    if (!onOpenCard) return;

    if (exactHandledRef.current === exact.id) return;
    onOpenCard(exact);
    exactHandledRef.current = exact.id;
  }, [exact, onOpenCard, openExactAutomatically]);

  /**
   * 지도 로드 핸들러
   * @description 지도 로드 시 isMapLoaded 플래그 활성화
   */
  const handleMapLoad = (instance: naver.maps.Map) => {
    setLoadedMap(instance);
  };

  /**
   * 사용자 지도 인터랙션(드래그/줌) 종료 시 liveState를 업데이트한다.
   * 검색 레벨 변화로 인한 자동 쿼리를 트리거한다.
   */
  const handleMapInteractionEnd = () => {
    if (autoFitRef.current) return;
    if (aggNavigateRef.current) return;
    if (!map.current) return;
    const coord = map.current.getCenter();
    const centerCoord = { lat: coord.y, lng: coord.x };
    const zoom = map.current.getZoom();
    const bounds = map.current.getBounds();
    const viewportBounds = toBoundsSnapshot(bounds);

    dispatch({
      type: 'MAP_INTERACTION_END',
      payload: {
        center: centerCoord,
        zoom,
        viewportBounds,
        source: 'user',
      },
    });
  };

  /**
   * 집계 마커 클릭 핸들러
   * @description 집계 마커 클릭 후 지도 이동/줌 반영 후 idle에서 bounds를 다시 읽어 커밋한다.
   */
  /**
   * 집계 마커 클릭 핸들러
   * @description 집계 마커 클릭 후 지도 이동/줌 반영 후 idle에서 bounds를 다시 읽어 커밋한다.
   * 이벤트 리스너 등록 순서와 플래그 관리가 중요하다.
   */
  const handleAggregationClick = (_: string, coord: Coord, nextZoom: number) => {
    if (!map.current) return;

    // handleIdle의 간섭을 막기 위해 플래그 설정
    aggNavigateRef.current = true;

    // 동작 수행 *전*에 리스너를 등록해야 놓치지 않음
    naver.maps.Event.once(map.current, 'idle', () => {
      if (!map.current) return;
      const settledCenter = map.current.getCenter();
      const settledZoom = map.current.getZoom();
      const settledBounds = toBoundsSnapshot(map.current.getBounds());

      // 처리 완료 후 플래그 해제
      aggNavigateRef.current = false;

      if (!settledBounds) return;

      dispatch({
        type: 'AGG_MARKER_CLICK',
        payload: {
          bounds: settledBounds,
          center: { lat: settledCenter.y, lng: settledCenter.x },
          zoom: settledZoom,
        },
      });
    });

    const nextLatLng = new naver.maps.LatLng(coord.lat, coord.lng);
    // morph를 사용하여 이동+줌을 원자적으로 처리 (단일 idle 이벤트 보장)
    map.current.morph(nextLatLng, nextZoom);
  };

  /**
   * 마커 클릭 핸들러
   * @description 마커 클릭 시 지도 중심 이동, 상세 정보 표시 및 마커 활성화 처리
   */
  const handleMarkerClick = (item: KindergartenListItem) => {
    dispatch({ type: 'CENTER_CHANGED', center: item.coords });
    onOpenCard?.(item);
  };

  return (
    <>
      <NaverMap
        gl
        ref={map}
        center={mapCenter}
        zoom={mapZoom}
        isPanto
        minZoom={7}
        maxZoom={19}
        baseTileOpacity={0.88}
        className='relative z-0 h-full w-full'
        onLoad={handleMapLoad}
        onClick={onMapClick}
        onBoundsChanged={handleBoundsChanged}
        onCenterChanged={handleCenterChanged}
        onZoomChanged={handleZoomChanged}
        onInit={handleIdle}
        onIdle={handleIdle}
        onDragEnd={handleMapInteractionEnd}
        onZoomEnd={handleMapInteractionEnd}
      >
        {/* 현재 위치 마커 */}
        {currentLocation && !(locationError instanceof LocationPermissionError) && (
          <Marker
            position={currentLocation}
            clickable={false}
            customIcon={{
              content: <ExploreCurrentLocationPin />,
              align: 'center',
            }}
          />
        )}

        {/* 지도 집계 마커 (줌레벨 0~12) */}
        {showAggregationMarkers &&
          aggregation.map((item) => (
            <Marker
              key={item.code}
              position={item.coord}
              onClick={() => handleAggregationClick(item.code, item.coord, item.nextZoom)}
              customIcon={{
                content: <AggregationMarker label={item.label} count={item.count} />,
                align: 'center',
              }}
            />
          ))}

        {visiblePins.map(({ key, item, items, isGroup, state, appearance }) => (
          <Marker
            key={key}
            position={item.coords}
            zIndex={100 - PIN_PRIORITY[state]}
            onClick={() => {
              if (isGroup) {
                onOpenAddressGroup?.(key);
                return;
              }
              handleMarkerClick(item);
            }}
            customIcon={{
              content: isGroup ? (
                <KindergartenCountPin count={items.length} appearance={appearance} fontFamily={labelMeasurement?.fontFamily} />
              ) : (
                <KindergartenPin item={item} appearance={appearance} fontFamily={labelMeasurement?.fontFamily} />
              ),
              align: PIN_LAYOUTS[appearance].align,
            }}
          />
        ))}

        {/* 개발용 BBox 디버깅 - 개발 환경에서만 표시 */}
        {process.env.NODE_ENV === 'development' && (
          <BBoxDebug serverBounds={geoBounds} viewportBounds={mapState.viewportBounds} map={loadedMap} />
        )}
      </NaverMap>
    </>
  );
}

export { MapView };
