'use client';

import { useCallback, useEffect, useRef } from 'react';
import { METHODS } from '@knockdog/bridge-core';

import { useBridge } from '@shared/lib/bridge';
import { detectPlatform, isNativeWebView } from '@shared/lib/device';
import { useForcedUpdateStore } from '@shared/store/forcedUpdateStore';

import { getAppMinVersion } from '../api/getAppMinVersion';
import { nextUpdateRequired, type UpdateCheck } from '../lib/isUpdateRequired';

/** 시작 때와 `appresume` 때 최소 버전을 확인해 강제 업데이트 상태를 스토어에 반영한다. */
function useForcedUpdate() {
  const bridge = useBridge();
  const isRequired = useForcedUpdateStore((state) => state.isRequired);
  const setRequired = useForcedUpdateStore((state) => state.setRequired);

  const latestCheck = useRef(0);

  const check = useCallback(async () => {
    const checkId = ++latestCheck.current;
    let result: UpdateCheck;
    try {
      const [{ version }, minVersions] = await Promise.all([
        bridge.request(METHODS.getAppVersion, {}),
        getAppMinVersion(),
      ]);
      const platform = detectPlatform();
      if (!version || platform === 'unknown') {
        result = { ok: false };
      } else {
        result = { ok: true, appVersion: version, minVersion: minVersions[platform] };
      }
    } catch (error) {
      console.warn('[forced-update] 최소 버전 확인 실패', error);
      result = { ok: false };
    }
    // 더 늦게 시작한 확인이 있으면 이 결과는 버린다.
    if (checkId !== latestCheck.current) return;
    setRequired(nextUpdateRequired(useForcedUpdateStore.getState().isRequired, result));
  }, [bridge, setRequired]);

  useEffect(() => {
    if (!isNativeWebView()) return;
    void check();
    const handleResume = () => void check();
    window.addEventListener('appresume', handleResume);
    return () => window.removeEventListener('appresume', handleResume);
  }, [check]);

  return { isRequired };
}

export { useForcedUpdate };
