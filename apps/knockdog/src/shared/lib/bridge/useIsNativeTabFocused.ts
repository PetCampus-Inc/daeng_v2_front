'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { isNativeWebView } from '@shared/lib/device';

declare global {
  interface Window {
    __knockdogNativeTabFocused?: boolean;
  }
}

interface UseIsNativeTabFocusedOptions {
  /**
   * 앱의 focus 이벤트가 타이밍 이슈로 누락돼도 일정 시간 뒤엔 focus로 간주하는 안전망(ms).
   * 앱이 blur라고 알린 상태(값이 false)에서는 적용하지 않는다. 기본값은 안전망 없음.
   */
  fallbackMs?: number;
}

/** 앱이 탭 포커스가 바뀔 때마다 보내는 이벤트를 구독한다. */
const subscribeNativeTabFocus = (onChange: () => void) => {
  window.addEventListener('knockdog:native-tab-focus', onChange);
  window.addEventListener('knockdog:native-tab-blur', onChange);
  return () => {
    window.removeEventListener('knockdog:native-tab-focus', onChange);
    window.removeEventListener('knockdog:native-tab-blur', onChange);
  };
};

/** 일반 웹은 항상 true, 앱 WebView는 앱이 넣어 준 값이 true일 때만 true(값이 아직 없으면 false). */
const getNativeTabFocusedSnapshot = () => !isNativeWebView() || window.__knockdogNativeTabFocused === true;

/** 서버 렌더링 때는 아직 알 수 없으므로 false. */
const getServerSnapshot = () => false;

/**
 * 이 WebView가 앱(React Native) 하단 탭에서 실제로 포커스된 상태인지 알려 준다.
 * 앱은 탭 WebView를 화면에 보이기 전에 미리 마운트해 두기 때문에, "마운트됨"과 "보이는 중"은 다르다.
 *
 * - 앱 WebView: 앱이 넣어 주는 `window.__knockdogNativeTabFocused` 값과
 *   `knockdog:native-tab-focus` / `knockdog:native-tab-blur` 이벤트를 따른다.
 * - 일반 웹 브라우저: 탭 개념이 없으므로 항상 true.
 */
const useIsNativeTabFocused = ({ fallbackMs }: UseIsNativeTabFocusedOptions = {}) => {
  const isFocused = useSyncExternalStore(subscribeNativeTabFocus, getNativeTabFocusedSnapshot, getServerSnapshot);
  const [hasFallbackElapsed, setHasFallbackElapsed] = useState(false);

  useEffect(() => {
    if (fallbackMs === undefined || !isNativeWebView()) return;

    // 앱이 blur라고 알리면 안전망으로 켜진 포커스도 끈다.
    const handleBlur = () => setHasFallbackElapsed(false);
    window.addEventListener('knockdog:native-tab-blur', handleBlur);

    const fallbackTimer = window.setTimeout(() => {
      if (window.__knockdogNativeTabFocused !== false) setHasFallbackElapsed(true);
    }, fallbackMs);

    return () => {
      window.removeEventListener('knockdog:native-tab-blur', handleBlur);
      window.clearTimeout(fallbackTimer);
    };
  }, [fallbackMs]);

  return isFocused || hasFallbackElapsed;
};

export { useIsNativeTabFocused };
