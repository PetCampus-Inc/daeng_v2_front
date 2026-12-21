'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** 덮개가 열리면 포커스를 안으로 옮기고 Tab이 밖으로 나가지 않게 하며, 닫히면 원래 자리로 돌려준다. */
function useModalFocus<T extends HTMLElement>(isShown: boolean) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const container = ref.current;
    if (!isShown || !container) return;

    const previous = document.activeElement as HTMLElement | null;
    container.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const items = container.querySelectorAll<HTMLElement>(FOCUSABLE);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }

      const active = document.activeElement;
      // 버튼이 잠기면 포커스가 밖(body)으로 빠질 수 있어, 밖에 있을 때도 안으로 데려온다.
      const isLeaving = event.shiftKey ? active === first || active === container : active === last;
      if (isLeaving || !container.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previous?.focus();
    };
  }, [isShown]);

  return ref;
}

export { useModalFocus };
