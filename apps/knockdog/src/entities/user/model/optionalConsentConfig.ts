import { route } from '@shared/constants/route';

interface OptionalConsentConfig {
  /** 이용약관 화면(S-03) 토글 라벨 */
  settingsLabel: string;
  /** 약관 전문 화면(S-04) 경로 */
  detailPath: string;
  /** 앱 녹화와 연결된 동의라 앱이 `supported=true`로 답할 때만 보인다. */
  requiresRecordingSupport: boolean;
  /** 켤 때 보여 줄 토스트 문구(C-01) */
  enableToast?: string;
}

/** 서버가 내려주는 선택 동의 종류별 화면 설정. 표에 없는 종류는 어디에서도 그리지 않는다. */
const OPTIONAL_CONSENT_CONFIG: Record<string, OptionalConsentConfig> = {
  ANALYTICS_CONSENT: {
    settingsLabel: '앱 이용 분석 동의',
    detailPath: route.terms.analytics.root,
    requiresRecordingSupport: true,
    enableToast: '앱 이용 분석에 동의했어요',
  },
};

export { OPTIONAL_CONSENT_CONFIG, type OptionalConsentConfig };
