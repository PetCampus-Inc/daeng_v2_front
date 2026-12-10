import { isExcludedAnalyticsUserId } from '@knockdog/bridge-core';

import type { OptionalConsents } from '@entities/user';

type RecordingConsentMessage = { enabled: boolean; observedAt: number };

const ANALYTICS_CONSENT_TYPE = 'ANALYTICS_CONSENT';

/**
 * 앱에 보낼 녹화 동의 값을 정한다. 보낼 값이 아직 없으면 `null`.
 * - 로그인하지 않았으면(로그아웃·탈퇴 포함) 지금 시각으로 꺼짐을 알린다.
 * - 목록을 아직 못 받았으면 보내지 않는다(옛 값으로 덮지 않기 위해). 받는 데 실패했고 쓸 값이 없으면 안전하게 꺼짐으로 알린다
 *   (계정이 바뀐 직후 이전 계정의 동의가 새 계정에 남지 않게).
 * - 분석 동의 항목이 없으면(문서 미게시) 꺼짐이다. 집계 제외 계정은 항상 꺼짐이다.
 */
function resolveRecordingConsentMessage({
  userId,
  consents,
  now,
  loadFailed = false,
}: {
  userId: string | null;
  consents: OptionalConsents | undefined;
  now: number;
  loadFailed?: boolean;
}): RecordingConsentMessage | null {
  if (!userId) return { enabled: false, observedAt: now };
  if (!consents) return loadFailed ? { enabled: false, observedAt: now } : null;

  const agreed = consents.items.find((item) => item.type === ANALYTICS_CONSENT_TYPE)?.agreed ?? false;
  return { enabled: agreed && !isExcludedAnalyticsUserId(userId), observedAt: consents.observedAt };
}

export { resolveRecordingConsentMessage, type RecordingConsentMessage };
