import type { KindergartenConnectionStatus } from '../model/kindergarten';

interface ConnectionStatusSource {
  connectionStatus?: KindergartenConnectionStatus | null;
  attending?: boolean;
}

/**
 * 유치원 연결 상태를 하나의 값으로 정한다.
 * - connectionStatus가 내려오면(null 포함) 그 값을 우선한다.
 * - 서버가 아직 connectionStatus를 내려주지 않는 환경(undefined)에서는 attending으로 폴백한다.
 */
function resolveConnectionStatus({ connectionStatus, attending }: ConnectionStatusSource): KindergartenConnectionStatus | null {
  if (connectionStatus !== undefined) return connectionStatus;
  return attending ? 'ATTENDING' : null;
}

export { resolveConnectionStatus };
