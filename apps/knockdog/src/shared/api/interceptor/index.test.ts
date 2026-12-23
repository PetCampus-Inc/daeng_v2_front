import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTPError } from 'ky';
import * as Sentry from '@sentry/nextjs';

import { ApiError } from '../model/error';
import { TOKEN_ERROR_CODE } from '../model/constant/authErrorCode';
import { insertAuthHeaderInterceptor, tokenRefreshInterceptor, transformErrorInterceptor } from './index';
import { reportCriticalFailure } from '@shared/lib/sentry/reportUnexpectedApiError';

const { getAccessToken, removeAccessToken, setAccessToken, logout, navigateToLogin, retryWithTokenRefresh, isTokenRecoveryReplay } = vi.hoisted(() => ({
  getAccessToken: vi.fn<() => string | null>(),
  removeAccessToken: vi.fn(),
  setAccessToken: vi.fn(),
  logout: vi.fn(),
  navigateToLogin: vi.fn(),
  retryWithTokenRefresh: vi.fn(),
  isTokenRecoveryReplay: vi.fn<() => boolean>(),
}));

vi.mock('@shared/utils', () => ({
  tokenUtils: {
    getAccessToken,
    removeAccessToken,
    setAccessToken,
    removeBearerPrefix: (token: string) => token.replace(/^Bearer\s+/i, ''),
  },
}));

vi.mock('@shared/lib/auth', () => ({ logout }));
vi.mock('@shared/lib/bridge', () => ({ navigateToLogin }));
vi.mock('./retryWithTokenRefresh', () => ({ retryWithTokenRefresh, isTokenRecoveryReplay }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const API_BASE_URL = 'https://api.knockdog.net';
const ACCESS_TOKEN = 'expired-access-token';

function expiredTokenRequest() {
  return new Request(`${API_BASE_URL}/api/v0/users/me`, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
  });
}

function unauthorizedResponse(code: string, status = 401) {
  return new Response(JSON.stringify({ code }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('API and critical failure reporting', () => {
  beforeEach(() => vi.mocked(Sentry.captureException).mockClear());

  it('reports a non-JSON 503 once with login context', async () => {
    const request = new Request(`${API_BASE_URL}/api/v0/auth/login`);
    const response = new Response('<h1>Service unavailable</h1>', { status: 503 });
    const error = new HTTPError(response, request, {} as never);

    await transformErrorInterceptor(error).catch((failure: unknown) => {
      expect(failure).toMatchObject({ status: 503, code: 'UNKNOWN_ERROR' });
      reportCriticalFailure('login', 'session', failure);
    });

    expect(Sentry.captureException).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: '[로그인] 세션 생성 실패 (HTTP 503)' }),
      { tags: { feature: 'login', stage: 'session', user_outcome: 'blocked', workaround: 'unknown', user_impact: 'login_attempt_failed', source: 'api', http_status: '503' } }
    );
  });

  it('reports a blog review failure with a title and user impact', async () => {
    const request = new Request(`${API_BASE_URL}/api/v0/kindergarten/123/blog-reviews?page=1`);
    const response = new Response(JSON.stringify({ code: 'INTERNAL', message: '서버 오류' }), { status: 500 });

    await expect(transformErrorInterceptor(new HTTPError(response, request, {} as never))).rejects.toThrow('서버 오류');
    expect(Sentry.captureException).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: '[블로그 리뷰] 목록 조회 실패 (HTTP 500)' }),
      { tags: { feature: 'blog_reviews', stage: 'fetch', user_outcome: 'blocked', workaround: 'unknown', user_impact: 'review_request_failed', source: 'api', http_status: '500' } }
    );
  });

  it('reports a final 429 but ignores an input validation failure', () => {
    reportCriticalFailure('album_upload', 'upload', new ApiError(422, 'VALIDATION_FAILED', 'invalid'));
    reportCriticalFailure('album_upload', 'upload', new ApiError(429, 'RATE_LIMITED', 'rate limited'));

    expect(Sentry.captureException).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
      tags: { feature: 'album_upload', stage: 'upload', user_outcome: 'blocked', workaround: 'unknown', user_impact: 'album_action_failed', source: 'critical_flow', http_status: '429' },
    });
  });
});

describe('tokenRefreshInterceptor', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', API_BASE_URL);
    getAccessToken.mockReturnValue(ACCESS_TOKEN);
    removeAccessToken.mockReset();
    setAccessToken.mockReset();
    logout.mockReset().mockResolvedValue(undefined);
    navigateToLogin.mockReset().mockResolvedValue(undefined);
    retryWithTokenRefresh.mockReset();
    isTokenRecoveryReplay.mockReset().mockReturnValue(false);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('refresh의 일시 실패에서는 기존 세션을 지우지 않는다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh.mockRejectedValueOnce(new Error('Network request failed'));

    const result = await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(result).toBe(response);
    expect(removeAccessToken).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('refresh가 리프레시 토큰 만료를 반환한 경우에만 로그아웃한다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh.mockRejectedValueOnce(
      new ApiError(401, TOKEN_ERROR_CODE.EXPIRED_REFRESH_TOKEN, '리프레시 토큰이 만료되었습니다.')
    );

    await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(logout).toHaveBeenCalledWith({
      notifyServer: false,
      cause: { stage: 'refresh', code: TOKEN_ERROR_CODE.EXPIRED_REFRESH_TOKEN, status: 401, apiPath: '/api/v0/users/me' },
    });
    expect(navigateToLogin).toHaveBeenCalledOnce();
  });

  it('refresh가 HTTP 400 REFRESH_TOKEN_MISSING으로 실패하면 로그아웃한다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh.mockRejectedValueOnce(
      new ApiError(400, TOKEN_ERROR_CODE.REFRESH_TOKEN_MISSING, '리프레시 토큰이 없습니다.')
    );

    await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(logout).toHaveBeenCalledWith({
      notifyServer: false,
      cause: { stage: 'refresh', code: TOKEN_ERROR_CODE.REFRESH_TOKEN_MISSING, status: 400, apiPath: '/api/v0/users/me' },
    });
    expect(navigateToLogin).toHaveBeenCalledOnce();
  });

  it('갱신 응답의 HTTP 400 INVALID_TOKEN은 로그아웃하지 않는다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh.mockRejectedValueOnce(new ApiError(400, TOKEN_ERROR_CODE.INVALID_TOKEN, '유효하지 않은 토큰'));

    await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('인증된 요청의 400 TOKEN_MISSING을 한 번만 처리한다', async () => {
    await Promise.all(Array.from({ length: 2 }, () =>
      tokenRefreshInterceptor(
        expiredTokenRequest(),
        {} as never,
        unauthorizedResponse(TOKEN_ERROR_CODE.TOKEN_MISSING, 400)
      )
    ));

    expect(logout).toHaveBeenCalledExactlyOnceWith({
      notifyServer: false,
      cause: { stage: 'protected_request', code: TOKEN_ERROR_CODE.TOKEN_MISSING, status: 400, apiPath: '/api/v0/users/me' },
    });
    expect(navigateToLogin).toHaveBeenCalledOnce();
  });

  it('로그아웃 요청의 EXPIRED_TOKEN은 토큰을 갱신한 뒤 재시도한다', async () => {
    const request = new Request(`${API_BASE_URL}/api/v0/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
    });
    const retried = new Response('ok', { status: 200 });
    retryWithTokenRefresh.mockResolvedValueOnce(retried);

    const result = await tokenRefreshInterceptor(
      request,
      {} as never,
      unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN)
    );

    expect(result).toBe(retried);
    expect(retryWithTokenRefresh).toHaveBeenCalledOnce();
    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('로그아웃 요청의 세션 무효 응답은 로그아웃을 다시 호출하지 않는다', async () => {
    const request = new Request(`${API_BASE_URL}/api/v0/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
    });

    const result = await tokenRefreshInterceptor(
      request,
      {} as never,
      unauthorizedResponse(TOKEN_ERROR_CODE.TOKEN_MISSING, 400)
    );

    expect(result.status).toBe(400);
    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('인증 헤더 없는 요청의 토큰 누락과 일반 HTTP 400은 세션을 유지한다', async () => {
    await tokenRefreshInterceptor(
      new Request(`${API_BASE_URL}/api/v0/auth/refresh`),
      {} as never,
      unauthorizedResponse(TOKEN_ERROR_CODE.TOKEN_MISSING, 400)
    );
    await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, unauthorizedResponse('VALIDATION_FAILED', 400));

    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('refresh가 INVALID_TOKEN이면 잠시 뒤 1회 재시도해 성공하면 로그아웃하지 않는다', async () => {
    vi.useFakeTimers();
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    const retried = new Response('ok', { status: 200 });
    retryWithTokenRefresh
      .mockRejectedValueOnce(new ApiError(401, TOKEN_ERROR_CODE.INVALID_TOKEN, '유효하지 않은 토큰'))
      .mockResolvedValueOnce(retried);

    const promise = tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);
    await vi.advanceTimersByTimeAsync(700);
    const result = await promise;

    expect(result).toBe(retried);
    expect(retryWithTokenRefresh).toHaveBeenCalledTimes(2);
    expect(logout).not.toHaveBeenCalled();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  it('메시지가 없는 토큰 누락 응답도 서버 오류 코드를 유지한다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.TOKEN_MISSING, 400);
    await expect(transformErrorInterceptor(new HTTPError(response, expiredTokenRequest(), {} as never)))
      .rejects.toMatchObject({ status: 400, code: TOKEN_ERROR_CODE.TOKEN_MISSING });
  });

  it('INVALID_TOKEN 재시도까지 실패하면 로그아웃한다', async () => {
    vi.useFakeTimers();
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh
      .mockRejectedValueOnce(new ApiError(401, TOKEN_ERROR_CODE.INVALID_TOKEN, '유효하지 않은 토큰'))
      .mockRejectedValueOnce(new ApiError(401, TOKEN_ERROR_CODE.INVALID_TOKEN, '유효하지 않은 토큰'));

    const promise = tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);
    await vi.advanceTimersByTimeAsync(700);
    const result = await promise;

    expect(result).toBe(response);
    expect(retryWithTokenRefresh).toHaveBeenCalledTimes(2);
    expect(logout).toHaveBeenCalledWith({
      notifyServer: false,
      cause: { stage: 'refresh', code: TOKEN_ERROR_CODE.INVALID_TOKEN, status: 401, apiPath: '/api/v0/users/me' },
    });
    expect(navigateToLogin).toHaveBeenCalledOnce();
  });

  it('복구 후 재전송된 요청이 또 INVALID_TOKEN이면 두 번째 복구를 시작하지 않고 로그아웃한다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.INVALID_TOKEN);
    isTokenRecoveryReplay.mockReturnValue(true);

    const result = await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(result).toBe(response);
    expect(retryWithTokenRefresh).not.toHaveBeenCalled();
    expect(logout).toHaveBeenCalledWith({
      notifyServer: false,
      cause: { stage: 'protected_request', code: TOKEN_ERROR_CODE.INVALID_TOKEN, status: 401, apiPath: '/api/v0/users/me' },
    });
    expect(navigateToLogin).toHaveBeenCalledOnce();
  });

  it('복구 후 재전송된 요청이 EXPIRED_TOKEN이면 복구를 반복하지 않는다', async () => {
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    isTokenRecoveryReplay.mockReturnValue(true);

    const result = await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(result).toBe(response);
    expect(retryWithTokenRefresh).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });

  it('공개 약관 페이지에서는 세션이 만료돼도 로그인 화면으로 보내지 않는다', async () => {
    vi.stubGlobal('window', { location: { pathname: '/terms/privacy' } });
    const response = unauthorizedResponse(TOKEN_ERROR_CODE.EXPIRED_TOKEN);
    retryWithTokenRefresh.mockRejectedValueOnce(
      new ApiError(401, TOKEN_ERROR_CODE.EXPIRED_REFRESH_TOKEN, '리프레시 토큰이 만료되었습니다.')
    );

    await tokenRefreshInterceptor(expiredTokenRequest(), {} as never, response);

    expect(logout).toHaveBeenCalledOnce();
    expect(navigateToLogin).not.toHaveBeenCalled();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe('insertAuthHeaderInterceptor', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', API_BASE_URL);
    getAccessToken.mockReturnValue(ACCESS_TOKEN);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('약관·정책 문서 공개 API에는 Authorization 헤더를 싣지 않는다', () => {
    const request = new Request(`${API_BASE_URL}/api/v0/legal-documents/PRIVACY_POLICY/versions`);

    insertAuthHeaderInterceptor(request);

    expect(request.headers.get('authorization')).toBeNull();
  });

  it('일반 API에는 Authorization 헤더를 싣는다', () => {
    const request = new Request(`${API_BASE_URL}/api/v0/users/me`);

    insertAuthHeaderInterceptor(request);

    expect(request.headers.get('authorization')).toBe(`Bearer ${ACCESS_TOKEN}`);
  });
});
