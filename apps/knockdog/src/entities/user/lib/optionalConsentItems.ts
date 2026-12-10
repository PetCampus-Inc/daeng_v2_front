import type { OptionalConsentItem } from '../api/optionalConsents';
import { OPTIONAL_CONSENT_CONFIG } from '../model/optionalConsentConfig';

/** 설정 표에 있는 종류만 남긴다. */
function knownItems(items: OptionalConsentItem[]): OptionalConsentItem[] {
  return items.filter((item) => Object.prototype.hasOwnProperty.call(OPTIONAL_CONSENT_CONFIG, item.type));
}

/**
 * 화면에 그릴 항목. 앱 녹화와 연결된 종류는 앱이 지원한다고 답했을 때(`true`)만 남는다.
 * `recordingSupported`가 `null`(아직 모름)이면 숨긴다.
 */
function visibleItems(items: OptionalConsentItem[], recordingSupported: boolean | null): OptionalConsentItem[] {
  return knownItems(items).filter(
    (item) => !OPTIONAL_CONSENT_CONFIG[item.type]?.requiresRecordingSupport || recordingSupported === true
  );
}

/** 화면에 그릴 항목 중 응답을 받아야 하는 것. */
function pendingItems(items: OptionalConsentItem[], recordingSupported: boolean | null): OptionalConsentItem[] {
  return visibleItems(items, recordingSupported).filter((item) => item.needsResponse);
}

export { knownItems, pendingItems, visibleItems };
