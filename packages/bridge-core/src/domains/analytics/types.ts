/** Firebase Analytics logEvent params — GA4 예약/커스텀 파라미터 */
type AnalyticsParamValue = string | number | boolean;

interface AnalyticsLogEventParams {
  name: string;
  params?: Record<string, AnalyticsParamValue>;
}

interface AnalyticsLogEventResult {
  ok: boolean;
}

/** Firebase Analytics screen_view — GA4페이지 제목 및 화면 클래스에 반영 */
interface AnalyticsLogScreenViewParams {
  /** GA screen_name / 웹 page_title */
  screen_name: string;
  screen_class?: string;
  params?: Record<string, AnalyticsParamValue>;
}

interface AnalyticsLogScreenViewResult {
  ok: boolean;
}

/** Firebase setUserId. null이면 로그아웃/계정 전환으로 식별을 지운다. */
interface AnalyticsSetUserIdParams {
  user_id: string | null;
  /**
   * false면 네이티브 수집을 끈다.
   * 없으면 기존 앱은 무시하고 수집을 켠다.
   */
  collection_enabled?: boolean;
}

interface AnalyticsSetUserIdResult {
  ok: boolean;
}

/** 앱이 화면 녹화(Clarity)를 지원하는지. 앱에 Clarity 프로젝트 ID가 들어 있을 때만 true. */
interface RecordingSupportResult {
  supported: boolean;
}

/** 웹이 앱에 알리는 녹화 동의 상태. */
interface SetRecordingConsentParams {
  enabled: boolean;
  /** 웹이 이 값을 확인한 시각(`Date.now()` 밀리초). 앱은 더 오래된 값을 무시한다. */
  observedAt: number;
}

interface SetRecordingConsentResult {
  ok: true;
}

export type {
  RecordingSupportResult,
  SetRecordingConsentParams,
  SetRecordingConsentResult,
  AnalyticsLogEventParams,
  AnalyticsLogEventResult,
  AnalyticsLogScreenViewParams,
  AnalyticsLogScreenViewResult,
  AnalyticsSetUserIdParams,
  AnalyticsSetUserIdResult,
  AnalyticsParamValue,
};
