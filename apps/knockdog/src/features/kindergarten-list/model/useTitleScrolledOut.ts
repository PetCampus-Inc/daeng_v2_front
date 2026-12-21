import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * 스크롤 영역 안의 제목이 위쪽으로 완전히 나갔는지 감지하는 훅
 *
 * @param scrollRootRef - 스크롤되는 요소의 ref
 * @returns titleRef(제목 요소에 붙이는 콜백 ref), isScrolledOut(제목이 화면 위로 나갔는지)
 */
function useTitleScrolledOut(scrollRootRef: RefObject<HTMLElement | null>) {
  const [titleElement, setTitleElement] = useState<HTMLElement | null>(null);
  const [isScrolledOut, setIsScrolledOut] = useState(false);

  const titleRef = useCallback((node: HTMLElement | null) => {
    setTitleElement(node);
  }, []);

  useEffect(() => {
    const scrollRoot = scrollRootRef.current;
    if (!titleElement || !scrollRoot) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const rootTop = entry.rootBounds?.top ?? 0;
        // 화면 아래로 나간 경우(탭 전환 등으로 위치가 바뀐 경우)는 제외하고, 위로 나간 경우만 센다
        setIsScrolledOut(!entry.isIntersecting && entry.boundingClientRect.bottom <= rootTop);
      },
      { root: scrollRoot, threshold: 0 }
    );
    observer.observe(titleElement);

    return () => observer.disconnect();
  }, [scrollRootRef, titleElement]);

  return { titleRef, isScrolledOut };
}

export { useTitleScrolledOut };
