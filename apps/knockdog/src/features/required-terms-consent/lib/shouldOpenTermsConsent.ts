/** 약관 동의 화면을 띄울지 정한다. 업데이트 창이 필요하면 제출 중이어도 비켜 준다(업데이트 버튼을 가리지 않게). */
function shouldOpenTermsConsent({
  hasScreen,
  userId,
  isSubmitting,
  isNativeTabFocused,
  isUpdateRequired,
}: {
  hasScreen: boolean;
  userId: string | undefined;
  isSubmitting: boolean;
  isNativeTabFocused: boolean;
  isUpdateRequired: boolean;
}): boolean {
  if (!hasScreen || !userId || isUpdateRequired) return false;
  // 제출 중에는 탭 포커스를 잃어도 닫지 않는다.
  return isSubmitting || isNativeTabFocused;
}

export { shouldOpenTermsConsent };
