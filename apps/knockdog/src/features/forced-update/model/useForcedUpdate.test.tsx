// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const getAppMinVersion = vi.hoisted(() => vi.fn());
const bridge = vi.hoisted(() => ({ request: () => Promise.resolve({ version: '4.0.0' }) }));
vi.mock('../api/getAppMinVersion', () => ({ getAppMinVersion }));
vi.mock('@shared/lib/bridge', () => ({ useBridge: () => bridge }));
vi.mock('@shared/lib/device', async () => ({
  ...(await vi.importActual<typeof import('@shared/lib/device/versionCompare')>('@shared/lib/device/versionCompare')),
  detectPlatform: () => 'ios',
  isNativeWebView: () => true,
}));

import { useForcedUpdateStore } from '@shared/store/forcedUpdateStore';

import { useForcedUpdate } from './useForcedUpdate';

describe('강제 업데이트 확인', () => {
  afterEach(() => {
    cleanup();
    useForcedUpdateStore.setState({ isRequired: false });
  });

  test('먼저 시작한 조회가 늦게 끝나도 최신 판정을 덮지 않는다', async () => {
    let finishFirst: (value: unknown) => void = () => {};
    getAppMinVersion
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce({ ios: '4.1.0', android: '4.1.0' });
    renderHook(() => useForcedUpdate());

    await act(async () => {
      window.dispatchEvent(new Event('appresume'));
    });
    expect(useForcedUpdateStore.getState().isRequired).toBe(true);

    await act(async () => finishFirst({ ios: '4.0.0', android: '4.0.0' }));
    expect(useForcedUpdateStore.getState().isRequired).toBe(true);
  });
});
