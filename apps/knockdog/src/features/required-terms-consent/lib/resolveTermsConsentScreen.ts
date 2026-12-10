import { pendingItems, type OptionalConsentItem } from '@entities/user';

type TermsConsentScreen =
  | { type: 'A'; optionalItems: OptionalConsentItem[] }
  | { type: 'B'; optionalItems: OptionalConsentItem[] }
  | null;

/**
 * 어떤 약관 동의 화면을 보여 줄지 정한다.
 * - A: 필수 약관에 아직 동의하지 않았다. 앱이 분석을 지원하고 응답할 항목이 있을 때만 선택 항목이 같이 보인다.
 * - B: 필수는 이미 동의했고 선택 항목만 응답이 필요하다.
 * - null: 아직 판단할 수 없거나(필수 동의 여부·앱 지원 여부를 모름) 보여 줄 것이 없다.
 */
function resolveTermsConsentScreen({
  hasAgreedRequiredTerms,
  recordingSupported,
  items,
}: {
  hasAgreedRequiredTerms: boolean | undefined;
  recordingSupported: boolean | null;
  items: OptionalConsentItem[] | undefined;
}): TermsConsentScreen {
  if (hasAgreedRequiredTerms === undefined || recordingSupported === null) return null;

  const optionalItems = items ? pendingItems(items, recordingSupported) : [];
  if (!hasAgreedRequiredTerms) return { type: 'A', optionalItems };
  return optionalItems.length > 0 ? { type: 'B', optionalItems } : null;
}

export { resolveTermsConsentScreen, type TermsConsentScreen };
