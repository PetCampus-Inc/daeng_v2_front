import * as Sentry from '@sentry/nextjs';

import { ApiError } from '@shared/api/model/error';
import { postLogout } from '@shared/api';
import { eventBus, tokenUtils } from '@shared/utils';
import { useUserStore } from '@entities/user';
import { clearPushDeviceRegistration, loadPushDeviceRegistration } from '@features/push/model/pushDeviceStorage';
import {
  beginPushDeviceLogout,
  endPushDeviceLogout,
  waitForPendingPushDeviceRegistration,
} from '@features/push/model/pendingPushDeviceRegistration';

import { clearAccountStorage } from './clearAccountStorage';

/**
 * 로그아웃 함수
 *
 * @description 로그아웃을 처리하는 함수입니다.
 *              서버에 로그아웃 요청을 보내 인증 토큰을 제거하고,
 *              로그인이 필요한 데이터 스토리지를 초기화합니다.
 */
interface LogoutOptions {
  /**
   * 이미 인증이 무효화된 경우 서버 로그아웃 요청을 생략합니다.
   * 401 인터셉터에서 다시 401이 발생하는 순환을 방지합니다.
   */
  notifyServer?: boolean;
  cause?: {
    stage: 'protected_request' | 'refresh';
    code: string;
    status: number;
    apiPath: string;
  };
}

const performLogout = async ({ notifyServer = true, cause }: LogoutOptions) => {
  const userId = useUserStore.getState().user?.userId;
  const screenPath = typeof window === 'undefined' ? undefined : window.location.pathname;
  let serverResult = notifyServer ? 'pending' : 'skipped';
  let serverError: ApiError | undefined;
  beginPushDeviceLogout();

  try {
    // 등록 요청이 완료된 뒤 ID를 읽어야, 로그아웃 중 생성된 등록도 서버에서 함께 해제할 수 있다.
    await waitForPendingPushDeviceRegistration();

    const currentUserId = useUserStore.getState().user?.userId;
    const registration = loadPushDeviceRegistration(currentUserId);
    const pushDeviceId = registration?.pushDeviceId;

    // 서버가 인증된 세션과 기기 등록의 소유 관계를 검증하고 함께 해제한다.
    // 다른 계정의 등록값은 절대 현재 세션의 로그아웃 body에 넣지 않는다.
    if (notifyServer) {
      try {
        await postLogout(pushDeviceId ? { pushDeviceId } : undefined);
        serverResult = 'succeeded';
      } catch (error) {
        serverResult = 'failed';
        if (error instanceof ApiError) serverError = error;
        throw error;
      }
    }

    // 네트워크 실패 시에는 다음 동일 계정 로그인에서 기기 등록을 재동기화할 수 있도록 보존한다.
    // 세션이 이미 무효화된 경우에는 다른 계정에 등록 정보가 이어지지 않도록 제거한다.
    clearPushDeviceRegistration(currentUserId);
  } finally {
    const reason = cause ? 'session_invalid' : 'user_requested';
    const title = cause
      ? `[로그아웃] ${cause.stage === 'refresh' ? '세션 갱신' : '인증 필요 요청'} 실패로 재로그인 필요 (${cause.code}, HTTP ${cause.status})`
      : serverResult === 'failed'
        ? '[로그아웃] 기기 세션 정리 · 서버 로그아웃 요청 실패'
        : '[로그아웃] 사용자 요청으로 세션 종료';
    try {
      Sentry.captureMessage(title, {
        level: cause || serverResult === 'failed' ? 'warning' : 'info',
        user: userId == null ? undefined : { id: String(userId) },
        tags: {
          auth_event: 'logout',
          feature: 'logout',
          stage: cause?.stage ?? (serverResult === 'failed' ? 'server_logout' : 'manual'),
          user_outcome: cause ? 'blocked' : serverResult === 'failed' ? 'recovered' : 'cancelled',
          workaround: 'unknown',
          user_impact: cause ? 'reauthentication_required' : 'local_session_ended',
          logout_reason: reason,
          logout_stage: cause?.stage ?? 'manual',
          server_result: serverResult,
          ...(cause && { error_code: cause.code, http_status: String(cause.status) }),
        },
        extra: {
          screen_path: screenPath,
          cleanup_at: new Date().toISOString(),
          api_path: cause?.apiPath,
          logout_api_error_code: serverError?.code,
          logout_api_http_status: serverError?.status,
        },
      });
    } finally {
      tokenUtils.removeAccessToken();
      eventBus.publish('auth:logout');
      clearAccountStorage();
      endPushDeviceLogout();
    }
  }
};

let pendingLogout: Promise<void> | undefined;

const logout = (options: LogoutOptions = {}) => {
  pendingLogout ??= performLogout(options).finally(() => {
    pendingLogout = undefined;
  });
  return pendingLogout;
};

export { logout };
