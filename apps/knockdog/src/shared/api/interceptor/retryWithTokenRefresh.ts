import { postTokenReissue } from '../endpoint/auth';

import { tokenUtils } from '@shared/utils';

// kyClient가 이 인터셉터를 구성에 사용하고, 이 인터셉터는 재시도를 위해 kyClient를
// 다시 참조하는 순환 구조다. 정적 import로 두면 번들러/엔진에 따라(JSC 등) 모듈이
// 아직 초기화되지 않은 시점에 참조돼 "Cannot access uninitialized variable" 오류가
// 날 수 있어, 실제로 필요한 시점(재시도 시)에 동적으로 불러온다.
const getApi = () => import('../client/kyClient').then((mod) => mod.default);

let isTokenRefreshing = false;

/**
 * 토큰 복구(refresh) 후 재전송된 요청인지 표시한다(KD3-886).
 * refresh는 성공했는데 보호 API가 계속 401 INVALID_TOKEN을 반환하면,
 * 재전송 요청이 인터셉터에서 또 복구를 시작해 무한 반복될 수 있어
 * 재전송 요청은 두 번째 복구를 시작하지 못하게 막는다.
 * ky가 요청 객체를 복제할 수 있어 WeakSet과 함께 method+url+토큰 키로도
 * 짧은 시간 동안 기억하고, 확인 시 소비한다.
 */
const recoveryReplayRequests = new WeakSet<Request>();
const recoveryReplayKeys = new Map<string, number>();
const RECOVERY_REPLAY_TTL_MS = 30_000;

const recoveryReplayKey = (method: string, url: string, accessToken: string) =>
  `${method} ${url} ${accessToken}`;

const markRecoveryReplay = (request: Request, accessToken: string) => {
  recoveryReplayRequests.add(request);
  recoveryReplayKeys.set(recoveryReplayKey(request.method, request.url, accessToken), Date.now());
};

const isTokenRecoveryReplay = (request: Request): boolean => {
  if (recoveryReplayRequests.has(request)) return true;

  const authorization = request.headers.get('authorization');
  if (!authorization) return false;

  const accessToken = tokenUtils.removeBearerPrefix(authorization);
  const key = recoveryReplayKey(request.method, request.url, accessToken);
  const markedAt = recoveryReplayKeys.get(key);
  if (markedAt === undefined) return false;

  recoveryReplayKeys.delete(key);
  return Date.now() - markedAt <= RECOVERY_REPLAY_TTL_MS;
};


/** 요청 대기열 (액세스 토큰 갱신 완료 시 호출될 콜백 함수 목록. 갱신이 실패하면 토큰 없이 실패 원인을 받는다) */
let subscribers: ((token?: string, error?: unknown) => void)[] = [];

/** 토큰 갱신 처리 함수 */
const retryWithTokenRefresh = async (request: Request): Promise<Response> => {
  // 토큰 갱신 중이라면 Request를 대기열에 추가
  if (isTokenRefreshing) return enqueueRequest(request);

  isTokenRefreshing = true;

  try {
    // 1. 액세스 토큰 갱신
    const newAccessToken = await refreshAccessToken();

    // 2. 대기열에 추가된 요청들을 새 토큰으로 재요청
    subscribers.forEach((cb) => cb(newAccessToken));

    // 3. 새 토큰으로 요청 재시도
    const authRequest = await createAuthRequest(request, newAccessToken);
    const api = await getApi();

    return api(authRequest);
  } catch (error) {
    // 리프레시 중 오류 발생 시, 대기열에 추가된 요청들도 같은 오류로 rejected 처리
    subscribers.forEach((cb) => cb(undefined, error));

    throw error;
  } finally {
    isTokenRefreshing = false;
    subscribers = [];
  }
};

/**
 * 액세스 토큰 갱신 함수
 *
 * @description 액세스 토큰을 갱신하고, 갱신된 액세스 토큰을 로컬 스토리지에 저장하는 함수입니다.
 */
const refreshAccessToken = async (): Promise<string> => {
  // 1. 액세스 토큰 갱신
  const response = await postTokenReissue();

  // 2. 헤더에서 액세스 토큰 추출
  const authorizationHeader = response.headers.get('authorization');

  // 3. 로컬 스토리지에 저장 후 반환
  if (authorizationHeader) {
    const newAccessToken = tokenUtils.removeBearerPrefix(authorizationHeader);
    tokenUtils.setAccessToken(newAccessToken);

    return newAccessToken;
  }

  throw new Error('Authorization 헤더에서 새로운 액세스 토큰을 찾을 수 없습니다.');
};

/** 대기열 추가 함수 */
const addSubscriber = (cb: (token?: string, error?: unknown) => void) => subscribers.push(cb);

/**
 * 요청을 토큰 갱신 대기열에 추가하는 함수
 *
 * @description 다른 요청이 액세스 토큰을 갱신 중일 때 사용되며,
 *              현재 요청을 토큰 갱신 완료 시 일괄 처리할 대기열에 추가하는 함수입니다.
 */
const enqueueRequest = async (request: Request): Promise<Response> => {
  return new Promise((resolve, reject) => {
    addSubscriber(async (newToken?: string, error?: unknown) => {
      if (!newToken) {
        // 갱신이 실제로 던진 오류를 그대로 전달한다 (앱이 만든 오류로 바꾸지 않는다)
        reject(error);
        return;
      }

      const authRequest = await createAuthRequest(request, newToken);
      const api = await getApi();
      resolve(api(authRequest));
    });
  });
};

/**
 * 요청 헤더에 액세스 토큰 추가하는 함수
 *
 * @description 요청 `Authorization` 헤더에 액세스 토큰 추가하는 함수입니다.
 */
const createAuthRequest = async (request: Request, accessToken: string) => {
  // 요청 바디 복사
  let body = null;
  if (request.body) body = await request.clone().arrayBuffer();

  // 헤더 복사 후 액세스 토큰 추가
  const headers = new Headers(request.headers);
  headers.delete('Authorization');
  headers.set('Authorization', `Bearer ${accessToken}`);

  const replayRequest = new Request(request.url, {
    method: request.method,
    headers,
    body,
    mode: request.mode,
    credentials: request.credentials,
    cache: request.cache,
    redirect: request.redirect,
    referrer: request.referrer,
    integrity: request.integrity,
  });

  markRecoveryReplay(replayRequest, accessToken);
  return replayRequest;
};

export { retryWithTokenRefresh, isTokenRecoveryReplay };
