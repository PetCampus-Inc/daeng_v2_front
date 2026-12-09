'use client';

import { useEffect, useRef, useState } from 'react';
import { METHODS } from '@knockdog/bridge-core';

import { useOptionalConsentsQuery, useUserStore } from '@entities/user';
import { isNativeWebView } from '@shared/lib/device';
import { useBridge } from '@shared/lib/bridge';

import { probeRecordingSupport } from '../lib/probeRecordingSupport';
import { resolveRecordingConsentMessage } from '../lib/resolveRecordingConsentMessage';
import { useRecordingSupportStore } from '../model/useRecordingSupportStore';

/** 앱 이용 분석 동의 상태를 앱(Clarity 녹화)에 알린다. 화면은 없고 루트 레이아웃에서 한 번만 둔다. */
function RecordingConsentSync() {
  const bridge = useBridge();
  const userId = useUserStore((state) => state.user?.userId ?? null);
  const supported = useRecordingSupportStore((state) => state.supported);
  const setSupported = useRecordingSupportStore((state) => state.setSupported);
  const [isHydrated, setIsHydrated] = useState(() => useUserStore.persist?.hasHydrated?.() ?? true);
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (useUserStore.persist?.hasHydrated?.()) {
      setIsHydrated(true);
      return;
    }
    return useUserStore.persist?.onFinishHydration?.(() => setIsHydrated(true));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void probeRecordingSupport({
      isNative: isNativeWebView(),
      request: (method, params, options) => bridge.request(method, params, options),
    }).then((value) => {
      if (!cancelled) setSupported(value);
    });
    return () => {
      cancelled = true;
    };
  }, [bridge, setSupported]);

  const isSupported = supported === true;
  const { data, isError, refetch } = useOptionalConsentsQuery(isHydrated && isSupported ? (userId ?? undefined) : undefined);

  useEffect(() => {
    if (!isHydrated || !isSupported) return;
    const message = resolveRecordingConsentMessage({ userId, consents: data, now: Date.now(), loadFailed: isError });
    if (!message) return;

    const key = `${message.enabled}:${message.observedAt}`;
    if (lastSent.current === key) return;
    lastSent.current = key;

    bridge.request(METHODS.analyticsSetRecordingConsent, message).catch((error) => {
      console.warn('[analytics] native setRecordingConsent failed', error);
    });
  }, [bridge, data, isError, isHydrated, isSupported, userId]);

  useEffect(() => {
    if (!isHydrated || !isSupported || !userId) return;
    // 캐시 값을 그대로 다시 보내지 않고, 서버에서 새로 받아 온 값만 보낸다.
    const handleResume = () => {
      void refetch();
    };
    window.addEventListener('appresume', handleResume);
    return () => window.removeEventListener('appresume', handleResume);
  }, [isHydrated, isSupported, refetch, userId]);

  return null;
}

export { RecordingConsentSync };
