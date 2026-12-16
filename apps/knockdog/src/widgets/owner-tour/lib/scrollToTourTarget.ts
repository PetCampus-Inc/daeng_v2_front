/** 화면 내용이 늦게 늘어나 대상이 밀려도 따라가는 시간(ms)과 확인 간격(ms) */
const FOLLOW_DURATION = 2000;
const FOLLOW_INTERVAL = 100;
/** 사용자가 직접 화면을 만지면 따라가기를 멈춘다. */
const USER_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'];

/** 대상을 담고 있는 스크롤 영역. 화면에 붙어 있어 스크롤할 수 없으면 null */
function findScroller(element: Element): Element | null {
  for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
    const { overflowY, position } = window.getComputedStyle(node);

    if (node !== element && /auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
    if (position === 'fixed') return null;
  }

  return document.scrollingElement;
}

/** 대상이 보이는 영역(하단 탭바 위)의 가운데에 오는 스크롤 위치. 스크롤할 수 없으면 null */
function getCenteredPosition(element: Element) {
  const scroller = findScroller(element);
  if (!scroller) return null;

  const nav = document.querySelector('[data-testid="bottom-nav"]');
  const isPage = scroller === document.scrollingElement;
  const area = isPage ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
  const visibleTop = Math.max(area.top, 0);
  const visibleBottom = Math.min(area.bottom, window.innerHeight, nav?.getBoundingClientRect().top ?? Infinity);
  const { top, bottom } = element.getBoundingClientRect();
  const distance = (top + bottom) / 2 - (visibleTop + visibleBottom) / 2;
  const maxTop = scroller.scrollHeight - scroller.clientHeight;

  return { scroller, top: Math.min(Math.max(scroller.scrollTop + distance, 0), maxTop) };
}

/**
 * 대상을 가운데로 부드럽게 스크롤하고, 잠시 동안 내용이 밀리면 다시 맞춘다.
 * @returns 따라가기를 멈추는 함수
 */
function followTourTarget(element: Element) {
  const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  let requestedTop: number | null = null;
  const follow = () => {
    const position = getCenteredPosition(element);
    // 움직이는 중에는 목적지가 같으므로 다시 요청하지 않는다. 다시 요청하면 뚝뚝 끊긴다.
    if (!position || (requestedTop !== null && Math.abs(position.top - requestedTop) < 2)) return;

    requestedTop = position.top;
    position.scroller.scrollTo({ top: position.top, behavior });
  };
  follow();
  const interval = window.setInterval(follow, FOLLOW_INTERVAL);
  const stop = () => {
    window.clearInterval(interval);
    window.clearTimeout(timeout);
    USER_EVENTS.forEach((type) => window.removeEventListener(type, stop, true));
  };
  const timeout = window.setTimeout(stop, FOLLOW_DURATION);
  USER_EVENTS.forEach((type) => window.addEventListener(type, stop, true));

  return stop;
}

export { findScroller, followTourTarget };
