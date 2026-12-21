// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { METHODS } from '@knockdog/bridge-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useHideNativeTabBar, useNativeTabBarDim } from './useNativeTabBarDim';

const mocks = vi.hoisted(() => ({
  isNativeWebView: vi.fn(),
  request:
    vi.fn<(method: string, payload: { dimmed?: boolean; visible?: boolean; requestId: number }) => Promise<void>>(),
}));

vi.mock('@shared/lib/device', () => ({ isNativeWebView: mocks.isNativeWebView }));
vi.mock('./BridgeProvider', () => {
  const bridge = { request: mocks.request };
  return { useBridge: () => bridge };
});

beforeEach(() => {
  mocks.isNativeWebView.mockReturnValue(true);
  mocks.request.mockReset().mockResolvedValue(undefined);
});

describe('useNativeTabBarDim', () => {
  it('dims on open, restores the dim on resume, and clears it on close', () => {
    const view = renderHook(useNativeTabBarDim, { initialProps: false });
    expect(mocks.request).not.toHaveBeenCalled();

    view.rerender(true);
    act(() => {
      window.dispatchEvent(new Event('appresume'));
    });
    view.rerender(false);
    window.dispatchEvent(new Event('appresume'));
    view.unmount();

    const calls = mocks.request.mock.calls;
    expect(calls.map(([method, payload]) => [method, payload.dimmed])).toEqual([
      [METHODS.navSetBottomTabBarDimmed, true],
      [METHODS.navSetBottomTabBarDimmed, true],
      [METHODS.navSetBottomTabBarDimmed, false],
    ]);
    const requestIds = calls.map(([, payload]) => payload.requestId);
    expect(requestIds).toEqual([...new Set(requestIds)].sort((first, second) => first - second));
  });

  it('clears the dim when the open screen unmounts', () => {
    const view = renderHook(useNativeTabBarDim, { initialProps: true });
    view.unmount();

    expect(mocks.request).toHaveBeenLastCalledWith(
      METHODS.navSetBottomTabBarDimmed,
      expect.objectContaining({ dimmed: false })
    );
  });

  it('does not call the native bridge in a browser', () => {
    mocks.isNativeWebView.mockReturnValue(false);
    const view = renderHook(useNativeTabBarDim, { initialProps: true });
    view.unmount();

    expect(mocks.request).not.toHaveBeenCalled();
  });
});

describe('useHideNativeTabBar', () => {
  it('hides the tab on open and focus, then restores it on close', () => {
    const view = renderHook((isOpen) => useHideNativeTabBar(isOpen, { rehideOnTabFocus: true }), {
      initialProps: false,
    });
    expect(mocks.request).not.toHaveBeenCalled();

    view.rerender(true);
    act(() => {
      window.dispatchEvent(new Event('knockdog:native-tab-focus'));
    });
    view.rerender(false);
    window.dispatchEvent(new Event('knockdog:native-tab-focus'));

    expect(mocks.request.mock.calls.map(([method, payload]) => [method, payload.visible])).toEqual([
      [METHODS.navSetBottomTabBarVisible, false],
      [METHODS.navSetBottomTabBarVisible, false],
      [METHODS.navSetBottomTabBarVisible, true],
    ]);
  });
});
