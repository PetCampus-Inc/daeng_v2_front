const LOGIN_ERROR_CODE = {
  /** 유효하지 않은 소셜 플랫폼 */
  INVALID_PROVIDER: 'INVALID_PROVIDER',
  /** 탈퇴한 사용자 */
  WITHDRAWN_USER: 'WITHDRAWN_USER',
  /** 재가입 제한 기간 */
  REJOINING_RESTRICTION_PERIOD: 'REJOINING_RESTRICTION_PERIOD',
} as const;

const TOKEN_ERROR_CODE = {
  /** 유효하지 않은 토큰 */
  INVALID_TOKEN: 'INVALID_TOKEN',
  /** 토큰 만료 */
  EXPIRED_TOKEN: 'EXPIRED_TOKEN',
  /** 토큰 누락 */
  TOKEN_MISSING: 'TOKEN_MISSING',
  /** 토큰 검증 실패 */
  TOKEN_VERIFICATION_FAILED: 'TOKEN_VERIFICATION_FAILED',
  /** 리프레시 토큰 만료 */
  EXPIRED_REFRESH_TOKEN: 'EXPIRED_REFRESH_TOKEN',
  /** 리프레시 토큰 쿠키 누락 */
  REFRESH_TOKEN_MISSING: 'REFRESH_TOKEN_MISSING',
  /** 인증되지 않은 요청 */
  UNAUTHORIZED_REQUEST: 'UNAUTHORIZED_REQUEST',
} as const;

const isMissingTokenError = (status: number, code: string) =>
  (status === 400 || status === 401) &&
  (code === TOKEN_ERROR_CODE.TOKEN_MISSING || code === TOKEN_ERROR_CODE.REFRESH_TOKEN_MISSING);

export { LOGIN_ERROR_CODE, TOKEN_ERROR_CODE, isMissingTokenError };
