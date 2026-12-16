'use client';

import { useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  autoUpdate,
  detectOverflow,
  offset,
  shift,
  useFloating,
  type Middleware,
  type Placement,
  type VirtualElement,
} from '@floating-ui/react';

import { cn } from '@knockdog/ui/lib';

import { findScroller } from '../lib/scrollToTourTarget';

interface OwnerTourTooltipProps {
  reference: Element | VirtualElement;
  placement: Placement;
  message: string;
  /** 뒤늦게 뜨는 말풍선은 서서히 나타나게 한다. */
  isFadeIn?: boolean;
}

/** 말풍선 꼬리 위치. 위·아래는 `placement`의 앞부분, 좌·우·가운데는 뒷부분이 정한다. */
const getTailClassName = (placement: Placement) => {
  const [side, alignment] = placement.split('-');

  return cn(
    side === 'bottom' ? '-top-1.5' : '-bottom-1.5',
    alignment === 'start' && 'left-7',
    alignment === 'end' && 'right-7',
    !alignment && 'left-1/2 -ml-1.5'
  );
};

/** 사라지는 말풍선을 보여 주는 시간(ms) */
const FADE_OUT_DURATION = 250;

/**
 * 말풍선이 없어질 때, 그 자리의 복사본을 남겨 서서히 지운다.
 * 가리키던 대상이 먼저 사라져도 위치가 튀지 않는다.
 */
function leaveFadingCopy(element: HTMLElement) {
  if (element.style.visibility === 'hidden' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const copy = element.cloneNode(true) as HTMLElement;
  if (!copy.animate) return;

  copy.removeAttribute('role');
  copy.setAttribute('aria-hidden', 'true');
  document.body.appendChild(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT_DURATION, easing: 'ease-out', fill: 'forwards' });
  window.setTimeout(() => copy.remove(), FADE_OUT_DURATION);
}

/**
 * 대상이 스크롤 영역 안에 있으면, 영역(과 위에 붙는 탭) 밖으로 나간 말풍선 부분을 잘라
 * 고정된 머리 부분을 덮지 않게 한다.
 * 위쪽은 스크롤한 만큼만 자른다. 첫 줄의 말풍선은 처음부터 영역 위에 걸쳐 보여야 한다.
 */
const clipToScroller = (reference: Element | VirtualElement): Middleware => ({
  name: 'clipToScroller',
  options: reference,
  async fn(state) {
    const scroller = reference instanceof Element ? findScroller(reference) : null;
    if (!scroller || scroller === document.scrollingElement) return {};

    const stickyTabs = scroller.querySelector('[role="tablist"]');
    const stickyHeight =
      stickyTabs && window.getComputedStyle(stickyTabs).position === 'sticky'
        ? stickyTabs.getBoundingClientRect().height
        : 0;
    const overflow = await detectOverflow(state, { boundary: scroller, padding: { top: stickyHeight } });

    const top = Math.min(Math.max(overflow.top, 0), scroller.scrollTop);

    return { data: { top, bottom: Math.max(overflow.bottom, 0) } };
  },
});

/** 다음에 누를 곳을 알려 주는 말풍선. 눌림을 가로채지 않는다. */
function OwnerTourTooltip({ reference, placement, message, isFadeIn = false }: OwnerTourTooltipProps) {
  const { refs, floatingStyles, isPositioned, middlewareData } = useFloating({
    strategy: 'fixed',
    placement,
    middleware: [offset(10), shift({ padding: 4 }), clipToScroller(reference)],
    whileElementsMounted: autoUpdate,
  });

  useLayoutEffect(() => {
    refs.setPositionReference(reference);
  }, [reference, refs]);

  useLayoutEffect(() => {
    const element = refs.floating.current;
    if (!element) return;

    return () => leaveFadingCopy(element);
  }, [refs]);

  // 평소에는 하단 탭바(z-99) 아래에 두고, 모달 안을 가리킬 때만 모달(z-modal 2000) 위로 올린다.
  const isInDialog =
    reference instanceof Element && reference.closest('[role="dialog"], [role="alertdialog"]') !== null;

  const clip = middlewareData.clipToScroller as { top: number; bottom: number } | undefined;
  // 그림자가 잘리지 않게 좌우는 넉넉히 둔다.
  const clipPath = clip && (clip.top || clip.bottom) ? `inset(${clip.top}px -20px ${clip.bottom}px -20px)` : undefined;

  return createPortal(
    <div
      ref={refs.setFloating}
      role='status'
      style={{ ...floatingStyles, clipPath, visibility: isPositioned ? 'visible' : 'hidden' }}
      className={cn(
        'bg-fill-secondary-800 pointer-events-none rounded-[10px] px-3.5 py-2.5 shadow-[0_4px_6px_#0000002e]',
        isInDialog ? 'z-[2001]' : 'z-[98]',
        // 위치를 transform으로 잡고 있어 투명도만 바꾼다.
        isFadeIn && 'transition-opacity duration-500 ease-out motion-reduce:transition-none',
        isFadeIn && !isPositioned && 'opacity-0'
      )}
    >
      <span className='label-semibold text-text-primary-inverse block leading-5! whitespace-nowrap'>{message}</span>
      <span className={cn('bg-fill-secondary-800 absolute size-3 -rotate-45', getTailClassName(placement))} />
    </div>,
    document.body
  );
}

export { OwnerTourTooltip };
