// @vitest-environment jsdom

import { beforeEach, expect, it, vi } from 'vitest';

import { logout } from './logout';

const mocks = vi.hoisted(() => ({
  captureMessage: vi.fn(),
  postLogout: vi.fn(),
  publish: vi.fn(),
  removeAccessToken: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({ captureMessage: mocks.captureMessage }));
vi.mock('@shared/api', () => ({ postLogout: mocks.postLogout }));
vi.mock('@shared/utils', () => ({
  eventBus: { publish: mocks.publish },
  tokenUtils: { removeAccessToken: mocks.removeAccessToken },
}));
vi.mock('@entities/user', () => ({ useUserStore: { getState: () => ({ user: { userId: 123 } }) } }));
vi.mock('@features/push/model/pushDeviceStorage', () => ({
  loadPushDeviceRegistration: vi.fn(),
  clearPushDeviceRegistration: vi.fn(),
}));
vi.mock('@features/push/model/pendingPushDeviceRegistration', () => ({
  beginPushDeviceLogout: vi.fn(),
  endPushDeviceLogout: vi.fn(),
  waitForPendingPushDeviceRegistration: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/mypage?private=value');
});

it('서버 요청이 실패해도 직접 로그아웃을 세션 정리 직전에 한 번 기록한다', async () => {
  const error = new Error('Network failure');
  mocks.postLogout.mockRejectedValueOnce(error);
  const first = logout();
  const second = logout();

  await expect(first).rejects.toBe(error);
  await expect(second).rejects.toBe(error);
  expect(mocks.captureMessage).toHaveBeenCalledExactlyOnceWith(
    'auth.logout: user_requested',
    expect.objectContaining({
      user: { id: '123' },
      tags: expect.objectContaining({ logout_reason: 'user_requested', server_result: 'failed' }),
      extra: expect.objectContaining({ screen_path: '/mypage', cleanup_at: expect.any(String) }),
    })
  );
  expect(mocks.captureMessage.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.removeAccessToken.mock.invocationCallOrder[0]!
  );
  expect(mocks.publish).toHaveBeenCalledExactlyOnceWith('auth:logout');
});

it('토큰 갱신 실패의 서버 코드와 요청 경로를 자동 로그아웃에 기록한다', async () => {
  await logout({
    notifyServer: false,
    cause: { stage: 'refresh', code: 'REFRESH_TOKEN_MISSING', status: 400, apiPath: '/api/v0/users/me' },
  });

  expect(mocks.postLogout).not.toHaveBeenCalled();
  expect(mocks.captureMessage).toHaveBeenCalledExactlyOnceWith(
    'auth.logout: REFRESH_TOKEN_MISSING',
    expect.objectContaining({
      tags: {
        auth_event: 'logout',
        logout_reason: 'session_invalid',
        logout_stage: 'refresh',
        server_result: 'skipped',
        error_code: 'REFRESH_TOKEN_MISSING',
        http_status: '400',
      },
      extra: expect.objectContaining({ api_path: '/api/v0/users/me' }),
    })
  );
});
