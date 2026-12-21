import { pendingItems, type OptionalConsentItem } from '@entities/user';

type TermsConsentScreen = { optionalItems: OptionalConsentItem[] } | null;

/** 필수 동의 또는 선택 항목 응답이 필요하면 동일한 약관 동의 화면을 연다. */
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
  if (hasAgreedRequiredTerms && optionalItems.length === 0) return null;
  return { optionalItems };
}

export { resolveTermsConsentScreen, type TermsConsentScreen };
