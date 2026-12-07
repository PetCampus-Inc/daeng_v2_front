import { useCallback } from 'react';
import { METHODS } from '@knockdog/bridge-core';
import { useBridge, useOpenExternalLink } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';

interface OpenNaverMapParams {
  address: string;
  coord?: { lat: number; lng: number } | null;
  name?: string;
}

interface OpenNaverRouteResult {
  opened?: boolean;
}

/**
 * 네이버 지도 웹 검색 주소. 앱이 없거나 앱 열기에 실패했을 때, 그리고 일반 브라우저에서 쓴다.
 */
const buildNaverMapWebUrl = (address: string) => {
  return `https://map.naver.com/p/search/${encodeURIComponent(address)}`;
};

/**
 * 좌표가 실제로 쓸 수 있는 값인지 확인한다. (0,0)이나 숫자가 아닌 값은 좌표 없음으로 본다.
 */
const hasValidCoord = (coord: OpenNaverMapParams['coord']): coord is { lat: number; lng: number } => {
  if (!coord) return false;
  if (!Number.isFinite(coord.lat) || !Number.isFinite(coord.lng)) return false;
  return !(coord.lat === 0 && coord.lng === 0);
};

/**
 * 주소를 네이버 지도로 여는 훅.
 * - 앱(WebView): 기존 브릿지 `naver.openRoute`로 네이버 지도 앱을 연다. 앱이 없으면 `opened: false`를 받아 웹 지도로 연다.
 * - 웹이거나 좌표가 없거나 앱 열기에 실패하면: 네이버 지도 웹으로 연다.
 */
const useOpenNaverMap = () => {
  const bridge = useBridge();
  const openExternalLink = useOpenExternalLink();

  return useCallback(
    async ({ address, coord, name }: OpenNaverMapParams) => {
      const webUrl = buildNaverMapWebUrl(address);

      if (!isNativeWebView() || !hasValidCoord(coord)) {
        openExternalLink(webUrl);
        return;
      }

      try {
        const result = await bridge.request<OpenNaverRouteResult>(METHODS.naverOpenRoute, {
          mode: 'car',
          to: { lat: coord.lat, lng: coord.lng, name },
          // 앱이 없으면 스토어 대신 웹 지도로 연다 (옛 앱은 이 값을 몰라 스토어로 이동한다)
          appNotInstalled: 'none',
        });

        if (result?.opened === false) openExternalLink(webUrl);
      } catch {
        openExternalLink(webUrl);
      }
    },
    [bridge, openExternalLink]
  );
};

export { useOpenNaverMap };
