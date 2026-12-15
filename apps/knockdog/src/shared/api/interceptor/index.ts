import { HTTPError, TimeoutError, type NormalizedOptions } from 'ky';

import { isTokenRecoveryReplay, retryWithTokenRefresh } from './retryWithTokenRefresh';

import { ApiError } from '../model/error';
import { REQUEST_FAILED_MESSAGE } from '../config/messages';
import { TOKEN_ERROR_CODE } from '../model/constant/authErrorCode';

import { tokenUtils } from '@shared/utils';
import { navigateToLogin } from '@shared/lib/bridge';
import { reportUnexpectedApiError } from '@shared/lib/sentry/reportUnexpectedApiError';

// '@shared/lib/auth'는 entities/user(유저 스토어·API)까지 정적으로 물고 있어, kyClient가
// 이 인터셉터를 구성에 쓰는 순환과 맞물리면 번들러/엔진(JSC 등)에 따라 순환 참조 중
// 모듈이 아직 초기화되지 않은 시점에 걸려 "Cannot access uninitialized variable" 오류가
// 날 수 있다. 실제로 로그아웃이 필요한 시점(401 처리)에만 동적으로 불러온다.
const getLogout = () => import('@shared/lib/auth').then((mod) => mod.logout);

const AUTH_PATH_PATTERN = /\/auth(?:\/|$)/;
const LOGOUT_PATH_PATTERN = /\/auth\/logout$/;
const INVALID_SESSION_CODES = new Set<string>([
  TOKEN_ERROR_CODE.EXPIRED_REFRESH_TOKEN,
  TOKEN_ERROR_CODE.INVALID_TOKEN,
  TOKEN_ERROR_CODE.REFRESH_TOKEN_MISSING,
  TOKEN_ERROR_CODE.UNAUTHORIZED_REQUEST,
  TOKEN_ERROR_CODE.TOKEN_VERIFICATION_FAILED,
]);

/**
 * 세션을 끝내야 하는 오류인지 확인한다.
 * 서버가 `REFRESH_TOKEN_MISSING`은 HTTP 400으로 내려주므로 이 코드만 400도 인정하고,
 * 나머지 코드는 401만 인정한다.
 */
const isInvalidSessionError = (error: unknown): error is ApiError => {
  if (!(error instanceof ApiError) || !INVALID_SESSION_CODES.has(error.code)) return false;

  return error.status === 401 || (error.status === 400 && error.code === TOKEN_ERROR_CODE.REFRESH_TOKEN_MISSING);
};

/**
 * INVALID_TOKEN을 받았을 때 로그아웃 전에 기다리는 시간.
 * 다른 WebView/탭이 같은 refresh 쿠키로 먼저 rotation을 끝냈다면, 잠시 뒤
 * 쿠키가 후계 토큰으로 갱신돼 있어 재시도가 성공할 수 있다(KD3-886).
 */
const INVALID_TOKEN_RETRY_DELAY_MS = 700;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isInvalidTokenError = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status === 401 && error.code === TOKEN_ERROR_CODE.INVALID_TOKEN;

/**
 * INVALID_TOKEN이면 즉시 로그아웃하지 않고, 짧게 기다린 뒤 refresh를 1회 재시도한다.
 * 재시도까지 무효 세션 오류면 그때 로그아웃한다.
 */
const retryOnceAfterInvalidToken = async (request: Request): Promise<Response> => {
  await delay(INVALID_TOKEN_RETRY_DELAY_MS);
  return retryWithTokenRefresh(request);
};

const logoutInvalidSession = async () => {
  await (await getLogout())({ notifyServer: false });
  await navigateToLogin();
};

/**
 * `beforeRequest` - `Authorization` 헤더에 액세스 토큰 삽입 인터셉터
 *
 * @description API 요청에 `Authorization` 헤더를 추가하는 인터셉터입니다.
 */
const insertAuthHeaderInterceptor = (request: Request) => {
  if (!isSameOrigin(request)) return;

  const pathname = new URL(request.url).pathname;
  const isAuthPath = AUTH_PATH_PATTERN.test(pathname);
  const requiresAuthorization = !isAuthPath || LOGOUT_PATH_PATTERN.test(pathname);

  if (requiresAuthorization) {
    // 제외 경로가 아니라면 Authorization 헤더 추가
    const token = tokenUtils.getAccessToken();

    if (token) request.headers.set('Authorization', `Bearer ${token}`);
  }
};

/**
 * 요청 URL이 동일한 `Origin`인지 확인하는 함수
 *
 * @param request - 요청 객체
 * @returns 동일 출처 여부
 */
const isSameOrigin = (request: Request) => {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  return !!(apiBaseUrl && request.url.includes(apiBaseUrl));
};

/**
 * 이전 세션의 늦은 401 응답이 새 세션을 로그아웃시키지 않도록 확인한다.
 * 인증 헤더 없이 보낸 요청(로그인·토큰 재발급 등)의 실패도 현재 세션을 무효화하지 않는다.
 */
const isStaleOrUnauthenticatedRequest = (request: Request) => {
  const authorization = request.headers.get('authorization');
  if (!authorization) return true;

  const requestToken = tokenUtils.removeBearerPrefix(authorization);
  return !requestToken || requestToken !== tokenUtils.getAccessToken();
};

/**
 * `afterResponse` - 액세스 토큰 업데이트 인터셉터
 *
 * @description API 응답 헤더에서 액세스 토큰을 추출하여 로컬 스토리지에 저장하는 인터셉터입니다.
 */
const updateAccessTokenInterceptor = (request: Request, _options: NormalizedOptions, response: Response): Response => {
  if (!isSameOrigin(request)) return response;

  const authHeader = response.headers.get('authorization');

  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const existingToken = tokenUtils.getAccessToken();
    const newToken = tokenUtils.removeBearerPrefix(authHeader);

    // 기존 토큰과 새 토큰이 다르면 새 토큰으로 업데이트
    if (existingToken !== newToken) {
      tokenUtils.setAccessToken(newToken);
    }
  }

  return response;
};

/**
 * `afterResponse` - 액세스 토큰 리프레시 인터셉터
 *
 * @description 액세스 토큰 만료 시, 토큰을 갱신한 뒤 API 요청을 재시도하는 인터셉터입니다.
 */
const tokenRefreshInterceptor = async (
  request: Request,
  _options: NormalizedOptions,
  response: Response
): Promise<Response> => {
  // 401 에러가 아니라면 그대로 반환
  if (response.status !== 401) return response;

  // 로그아웃 후 남아 있던 탭 WebView의 요청, 또는 새 로그인 전의 요청은
  // 현재 세션과 토큰이 다르다. 이 응답으로 새 세션을 정리하면 안 된다.
  if (isStaleOrUnauthenticatedRequest(request)) return response;

  // 이미 토큰 복구 후 재전송된 요청이면 두 번째 복구를 시작하지 않는다.
  // refresh가 성공했는데도 INVALID_TOKEN이 계속되면 세션이 실제로 무효한
  // 것으로 보고 로그아웃하고, 그 외 코드는 응답을 그대로 반환한다(KD3-886).
  if (isTokenRecoveryReplay(request)) {
    let replayCode: string | undefined;
    try {
      ({ code: replayCode } = (await response.clone().json()) as ApiError);
    } catch {
      return response;
    }
    if (replayCode && INVALID_SESSION_CODES.has(replayCode)) {
      await logoutInvalidSession();
    }
    return response;
  }

  let code: string;
  try {
    ({ code } = (await response.clone().json()) as ApiError);
  } catch {
    return response;
  }

  if (code === TOKEN_ERROR_CODE.EXPIRED_TOKEN) {
    try {
      return await retryWithTokenRefresh(request);
    } catch (error) {
      // 동시 재발급 경합에서 진 경우일 수 있어, INVALID_TOKEN은 한 번 더 시도한다.
      if (isInvalidTokenError(error)) {
        try {
          return await retryOnceAfterInvalidToken(request);
        } catch (retryError) {
          if (isInvalidSessionError(retryError)) {
            await logoutInvalidSession();
          }
          return response;
        }
      }

      if (isInvalidSessionError(error)) {
        await logoutInvalidSession();
      }

      return response;
    }
  }

  if (code === TOKEN_ERROR_CODE.INVALID_TOKEN) {
    try {
      return await retryOnceAfterInvalidToken(request);
    } catch (error) {
      if (isInvalidSessionError(error)) {
        await logoutInvalidSession();
      }

      return response;
    }
  }

  if (INVALID_SESSION_CODES.has(code)) {
    await logoutInvalidSession();
  }

  return response;
};

/**
 * `beforeError` - 에러 응답 데이터 변환 인터셉터
 *
 * @description API 에러 응답 데이터를 `ApiError` 객체로 변환하여 반환하는 인터셉터입니다.
 */
const transformErrorInterceptor = async (error: HTTPError | TimeoutError) => {
  if (error instanceof TimeoutError) {
    throw new ApiError(408, 'TIMEOUT', REQUEST_FAILED_MESSAGE);
  }

  const { status } = error.response;

  const response: unknown = await error.response.clone().json().catch(() => undefined);
  const apiError =
    response &&
    typeof response === 'object' &&
    'code' in response &&
    typeof response.code === 'string' &&
    'message' in response &&
    typeof response.message === 'string'
      ? new ApiError(status, response.code, response.message)
      : new ApiError(status, 'UNKNOWN_ERROR', REQUEST_FAILED_MESSAGE);

  reportUnexpectedApiError(apiError, new URL(error.request.url).pathname);
  throw apiError;
};

export {
  insertAuthHeaderInterceptor,
  updateAccessTokenInterceptor,
  tokenRefreshInterceptor,
  transformErrorInterceptor,
};
