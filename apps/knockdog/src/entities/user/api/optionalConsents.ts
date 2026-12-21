import { api, type ApiResponse } from '@shared/api';

interface OptionalConsentItem {
  /** 선택 동의 종류. 서버가 새 종류를 더해도 설정 표에 없으면 화면에서 무시한다. */
  type: string;
  title: string;
  /** 현행 약관 문서 ID. 동의·철회를 보낼 때 그대로 돌려보낸다. */
  legalDocumentId: number;
  agreed: boolean;
  /** 아직 응답하지 않았거나 재동의가 필요한 새 버전이 시행되어 다시 응답을 받아야 한다. */
  needsResponse: boolean;
  changedAt: string | null;
}

interface OptionalConsents {
  items: OptionalConsentItem[];
  /** 이 값을 확인한 시각(요청을 보내기 전). 앱이 더 오래된 값을 걸러내는 기준이다. */
  observedAt: number;
}

interface PutOptionalConsentInput {
  type: string;
  legalDocumentId: number;
  agreed: boolean;
}

/** `GET` - 선택 동의 목록과 내 응답 상태 */
async function getOptionalConsents(): Promise<OptionalConsents> {
  // 응답이 늦게 와도 "요청 시점의 서버 값"이므로 시각은 보내기 전에 잡는다.
  const observedAt = Date.now();
  const response = await api.get('user/optional-consents').json<ApiResponse<{ items: OptionalConsentItem[] }>>();
  return { items: response.data.items, observedAt };
}

/** `PUT` - 선택 동의 동의·철회. */
async function putOptionalConsent({ type, legalDocumentId, agreed }: PutOptionalConsentInput) {
  const response = await api
    .put(`user/optional-consents/${type}`, { json: { agreed, legalDocumentId } })
    .json<ApiResponse<OptionalConsentItem>>();
  // 응답을 받은 시점이 서버에 반영된 뒤이므로 시각은 응답 뒤에 잡는다.
  return { item: response.data, observedAt: Date.now() };
}

export {
  getOptionalConsents,
  putOptionalConsent,
  type OptionalConsentItem,
  type OptionalConsents,
  type PutOptionalConsentInput,
};
