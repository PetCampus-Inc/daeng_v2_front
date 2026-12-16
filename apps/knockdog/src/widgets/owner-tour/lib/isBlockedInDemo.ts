/**
 * 체험 중에는 설계에 있는 버튼만 동작한다. 되는 곳에 `data-demo-allowed`를 달고, 나머지 버튼은 모두 막는다.
 */

/** 누르는 것으로 보는 요소. 글을 적는 입력칸은 넣지 않는다. */
const CONTROL_SELECTOR =
  'button, a[href], label, summary, input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"]';

/** 가장 가까운 표시가 이긴다. 헤더 뒤로가기 버튼은 늘 된다. */
const MARKER_SELECTOR = '[data-demo-allowed], [data-demo-blocked], [data-header-back]';

/** 안에서 누르는 것이 모두 되는 곳: 모달·시트·토스트 */
const OPEN_AREA_SELECTOR = '[role="dialog"], [role="alertdialog"], [data-swipe-direction]';

/** 원생 승인 완료 모달에서 유일하게 되는 버튼 */
const APPROVAL_ACTION_LABEL = '이용권 충전하기';

const isApprovalAction = (element: Element) => element.textContent?.trim() === APPROVAL_ACTION_LABEL;

/** 체험 중에 눌러도 동작하면 안 되는 요소인지 확인한다. */
function isBlockedInDemo(element: Element) {
  const marker = element.closest(MARKER_SELECTOR);
  if (marker) return marker.hasAttribute('data-demo-blocked');

  const control = element.closest(CONTROL_SELECTOR);
  if (!control) return false;

  const openArea = control.closest(OPEN_AREA_SELECTOR);
  if (!openArea) return true;

  const hasApprovalAction = Array.from(openArea.querySelectorAll('button')).some(isApprovalAction);
  return hasApprovalAction && !isApprovalAction(control);
}

export { isBlockedInDemo };
