// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CurrentLocationFAB } from './CurrentLocationFAB';

const { dispatch, getLocationPermission, requestLocationPermission, refetch, setBaseType, openSystemSetting } =
  vi.hoisted(() => ({
    dispatch: vi.fn(),
    getLocationPermission: vi.fn(),
    requestLocationPermission: vi.fn(),
    refetch: vi.fn(),
    setBaseType: vi.fn(),
    openSystemSetting: vi.fn(),
  }));

vi.mock('../model/useSearchMachine', () => ({
  useSearchMachine: () => ({ dispatch, liveState: { center: null } }),
}));

vi.mock('@shared/lib', () => ({
  getLocationPermission,
  requestLocationPermission,
  useGeolocationQuery: () => ({ refetch }),
  openSystemSetting,
  LocationPermissionError: class extends Error {},
}));

vi.mock('@shared/store', () => ({
  useBasePointType: () => ({ setBaseType }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('현재 위치 권한 거부', () => {
  it.each(['denied', 'undetermined'])('초기 권한 상태가 %s일 때 거부하면 안내를 연다', async (status) => {
    getLocationPermission.mockResolvedValue(status);
    requestLocationPermission.mockResolvedValue({ status: 'denied', canAskAgain: true });
    const onPermissionDenied = vi.fn();

    render(<CurrentLocationFAB onPermissionDenied={onPermissionDenied} />);
    fireEvent.click(screen.getByRole('button', { name: '현재 위치' }));

    await waitFor(() => expect(onPermissionDenied).toHaveBeenCalledOnce());
    expect(requestLocationPermission).toHaveBeenCalledTimes(status === 'undetermined' ? 1 : 0);
    expect(setBaseType).not.toHaveBeenCalled();
    expect(refetch).not.toHaveBeenCalled();
    expect(openSystemSetting).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });
});
