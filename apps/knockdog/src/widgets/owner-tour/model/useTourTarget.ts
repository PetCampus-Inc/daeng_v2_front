import { useEffect, useState } from 'react';

import type { TourTooltipStep } from '../config/tourTooltips';
import type { VirtualElement } from '@floating-ui/react';
import { isNativeWebView } from '@shared/lib/device';

interface TourTarget {
  step: TourTooltipStep;
  reference: Element | VirtualElement;
}

const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const OPEN_DIALOG_SELECTOR = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

/** 그려져 있고 좌우로 벗어나지 않은 요소인지. 위아래는 스크롤하면 보일 수 있다. */
const isRendered = (element: Element) => {
  const { width, left, right } = element.getBoundingClientRect();

  return width > 0 && left >= 0 && right <= window.innerWidth + 1;
};

/** 스크롤 없이 지금 보이는 요소인지 */
const isInViewport = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();

  return bottom > 0 && top < window.innerHeight;
};

/** 앱에는 웹 하단 탭이 없어, 화면 아래 탭 자리를 가리키는 가상 대상을 만든다. */
const createNativeTabReference = (position: number): VirtualElement => ({
  getBoundingClientRect: () => {
    const width = window.innerWidth * 0.2;
    const x = window.innerWidth * position - width / 2;
    const y = window.innerHeight;

    return { x, y, width, height: 0, top: y, bottom: y, left: x, right: x + width };
  },
});

/** 후보 순서대로, 조건에 맞게 그려진 첫 대상 */
function findStepTarget(
  steps: TourTooltipStep[],
  dismissedKeys: string[],
  isCandidate: (element: Element) => boolean
): TourTarget | null {
  const hasDialog = document.querySelector(OPEN_DIALOG_SELECTOR) !== null;

  for (const step of steps) {
    if (dismissedKeys.includes(step.key)) continue;

    const element = Array.from(document.querySelectorAll(step.selector)).find(
      (candidate) =>
        (!step.text || candidate.textContent?.trim() === step.text) && isRendered(candidate) && isCandidate(candidate)
    );

    if (element) {
      // 시트·모달이 덮고 있으면 뒤에 있는 대상은 가리키지 않는다.
      if (hasDialog && !element.closest(DIALOG_SELECTOR)) continue;
      return { step, reference: element };
    }

    if (step.nativeTabPosition && isNativeWebView() && !hasDialog) {
      return { step, reference: createNativeTabReference(step.nativeTabPosition) };
    }
  }

  return null;
}

/** 스크롤로 사라지는 말풍선은 같은 대상을 유지해야 다른 카드로 뛰지 않는다. */
const findTarget = (steps: TourTooltipStep[], dismissedKeys: string[], previous: TourTarget | null) => {
  const activeSteps = steps.filter((step) => step.fadeWhenTailLeaves && step.key === previous?.step.key);
  const activeTarget = findStepTarget(activeSteps, dismissedKeys, (element) => element === previous?.reference);

  return (
    activeTarget ??
    findStepTarget(steps, dismissedKeys, isInViewport) ??
    findStepTarget(steps, dismissedKeys, () => true)
  );
};

/** 화면이 바뀔 때마다 말풍선 대상과 모달 열림을 다시 찾는다. */
function useTourTarget(steps: TourTooltipStep[], dismissedKeys: string[]) {
  const [target, setTarget] = useState<TourTarget | null>(null);
  const [hasDialog, setHasDialog] = useState(false);
  // 내용이 같으면 구독을 다시 걸지 않는다.
  const signature = JSON.stringify([steps, dismissedKeys]);

  useEffect(() => {
    const [currentSteps, currentDismissedKeys] = JSON.parse(signature) as [TourTooltipStep[], string[]];
    let frame = 0;

    const update = () => {
      frame = 0;
      setHasDialog(document.querySelector(OPEN_DIALOG_SELECTOR) !== null);
      setTarget((previous) => {
        const next = findTarget(currentSteps, currentDismissedKeys, previous);
        const isSame =
          previous?.step.key === next?.step.key &&
          previous?.step.message === next?.step.message &&
          (previous?.reference === next?.reference || (next !== null && !(next.reference instanceof Element)));

        return isSame ? previous : next;
      });
    };
    const scheduleUpdate = () => {
      frame ||= window.requestAnimationFrame(update);
    };

    const observer = new MutationObserver(scheduleUpdate);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state', 'class', 'style', 'hidden'],
    });
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, true);
    scheduleUpdate();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.cancelAnimationFrame(frame);
    };
  }, [signature]);

  return { target, hasDialog };
}

export { useTourTarget };
export type { TourTarget };
