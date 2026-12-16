const DEMO_COOKIE_NAME = 'knockdog-owner-tour';

/** 지금 체험 중인지 확인한다. */
function isDemoModeActive() {
  if (typeof document === 'undefined') return false;

  return document.cookie.split('; ').includes(`${DEMO_COOKIE_NAME}=1`);
}

/** 체험 중 표시를 켜거나 끈다. */
function setDemoMode(isActive: boolean) {
  const lifetime = isActive ? '' : '; max-age=0';

  document.cookie = `${DEMO_COOKIE_NAME}=1; path=/; SameSite=Lax${lifetime}`;
}

/** 체험에서 승인 완료 창을 거쳐 충전 화면에 왔다는 주소 표시 */
const DEMO_FROM_APPROVAL_QUERY_KEY = 'demoFromApproval';

export { DEMO_FROM_APPROVAL_QUERY_KEY, isDemoModeActive, setDemoMode };
