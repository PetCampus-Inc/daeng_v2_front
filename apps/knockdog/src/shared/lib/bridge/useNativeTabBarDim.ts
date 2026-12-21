'use client';

import { useEffect } from 'react';
import { METHODS } from '@knockdog/bridge-core';

import { isNativeWebView } from '@shared/lib/device';

import { useBridge } from './BridgeProvider';

let lastRequestId = 0;

const useNativeTabBarDim = (isDimmed: boolean) => {
  const bridge = useBridge();

  useEffect(() => {
    if (!isDimmed || !isNativeWebView()) return;

    const setDimmed = (dimmed: boolean) => {
      lastRequestId = Math.max(Date.now(), lastRequestId + 1);
      void bridge.request(METHODS.navSetBottomTabBarDimmed, { dimmed, requestId: lastRequestId }).catch(() => {
        // Older app builds may not implement the RPC. The WebView backdrop remains available.
      });
    };
    const handleResume = () => setDimmed(true);

    setDimmed(true);
    window.addEventListener('appresume', handleResume);

    return () => {
      window.removeEventListener('appresume', handleResume);
      setDimmed(false);
    };
  }, [bridge, isDimmed]);
};

interface HideNativeTabBarOptions {
  /** 앱이 Stack 화면에서 탭 화면으로 돌아오면 하단 탭을 다시 보이게 하므로, 돌아올 때 다시 숨긴다 */
  rehideOnTabFocus?: boolean;
}

/**
 * 하단 네이티브 탭바를 숨긴다. 숨김이 풀리면(또는 화면이 사라지면) 다시 보이게 한다.
 */
const useHideNativeTabBar = (isHidden: boolean, { rehideOnTabFocus = false }: HideNativeTabBarOptions = {}) => {
  const bridge = useBridge();

  useEffect(() => {
    if (!isHidden || !isNativeWebView()) return;

    const setVisible = (visible: boolean) => {
      lastRequestId = Math.max(Date.now(), lastRequestId + 1);
      void bridge.request(METHODS.navSetBottomTabBarVisible, { visible, requestId: lastRequestId }).catch(() => {});
    };
    const handleResume = () => setVisible(false);
    setVisible(false);
    window.addEventListener('appresume', handleResume);
    if (rehideOnTabFocus) window.addEventListener('knockdog:native-tab-focus', handleResume);

    return () => {
      window.removeEventListener('appresume', handleResume);
      window.removeEventListener('knockdog:native-tab-focus', handleResume);
      setVisible(true);
    };
  }, [bridge, isHidden, rehideOnTabFocus]);
};

export { useHideNativeTabBar, useNativeTabBarDim };
