// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { useTermsDetailNavigation } from './useTermsDetailNavigation';

const push = vi.hoisted(() => vi.fn());
vi.mock('@shared/lib/bridge', () => ({ useStackNavigation: () => ({ push }) }));
vi.mock('@shared/lib/device', () => ({ isNativeWebView: () => true }));
vi.mock('@shared/ui/toast', () => ({ toast: vi.fn() }));

afterEach(cleanup);

test('전문 이동 중 탭 포커스를 잃어도 뒤로 돌아오기 전까지 동의 화면을 유지한다', async () => {
  const { result } = renderHook(useTermsDetailNavigation);
  await act(() => result.current.openTermsDetail('/terms/privacy', 12));
  expect(push).toHaveBeenCalledWith({ pathname: '/terms/privacy', query: { versionId: 12 } });
  act(() => {
    window.dispatchEvent(new Event('knockdog:native-tab-blur'));
  });
  expect(result.current.isViewingDetail).toBe(true);
  act(() => {
    window.dispatchEvent(new Event('knockdog:native-tab-focus'));
  });
  expect(result.current.isViewingDetail).toBe(false);
});

test('전문 이동에 실패하면 화면 유지 상태를 해제한다', async () => {
  push.mockRejectedValueOnce(new Error('navigation failed'));
  const { result } = renderHook(useTermsDetailNavigation);
  await act(() => result.current.openTermsDetail('/terms/privacy'));
  expect(result.current.isViewingDetail).toBe(false);
});
