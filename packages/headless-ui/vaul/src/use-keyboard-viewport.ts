import { useEffect, type MutableRefObject, type RefObject } from 'react';

import { isInput } from './use-prevent-scroll';

const KEYBOARD_OPEN_THRESHOLD = 100;
const COMPACT_VIEWPORT_HEIGHT = 460;

interface KeyboardViewportParams {
  drawerRef: RefObject<HTMLDivElement>;
  overlayRef: RefObject<HTMLDivElement>;
  keyboardIsOpen: MutableRefObject<boolean>;
}

/** Keep a bottom drawer within the visible viewport while its own input is being edited. */
const bindKeyboardViewport = ({ drawerRef, overlayRef, keyboardIsOpen }: KeyboardViewportParams) => {
  const viewport = window.visualViewport;
  if (!viewport) return;

  let activeDrawer: HTMLDivElement | null = null;
  let activeOverlay: HTMLDivElement | null = null;
  let previousScrollTop = 0;

  const restore = () => {
    if (activeDrawer) {
      activeDrawer.removeAttribute('data-vaul-keyboard-open');
      activeDrawer.removeAttribute('data-vaul-keyboard-compact');
      activeDrawer.style.removeProperty('--vaul-keyboard-inset');
      activeDrawer.style.removeProperty('--vaul-keyboard-viewport-height');
      activeDrawer.scrollTop = previousScrollTop;
    }
    activeOverlay?.removeAttribute('data-vaul-keyboard-open');
    activeDrawer = null;
    activeOverlay = null;
    keyboardIsOpen.current = false;
  };

  const syncViewport = () => {
    const drawer = drawerRef.current;
    const focused = document.activeElement;
    const isFocusedInput =
      !!focused &&
      isInput(focused) &&
      !focused.hasAttribute('readonly') &&
      focused.getAttribute('inputmode') !== 'none';
    const isOwnInput = isFocusedInput && focused.closest('[data-vaul-drawer]') === drawer;
    // iOS WebView may also resize innerHeight when focusing an input. Use the current viewport difference.
    const keyboardHeight = window.innerHeight - viewport.height;
    if (
      !drawer ||
      viewport.scale !== 1 ||
      keyboardHeight <= KEYBOARD_OPEN_THRESHOLD ||
      (!isOwnInput && (activeDrawer !== drawer || isFocusedInput))
    ) {
      restore();
      return;
    }

    if (activeDrawer !== drawer) {
      restore();
      activeDrawer = drawer;
      previousScrollTop = drawer.scrollTop;
    }
    if (activeOverlay !== overlayRef.current) {
      activeOverlay?.removeAttribute('data-vaul-keyboard-open');
      activeOverlay = overlayRef.current;
    }
    keyboardIsOpen.current = true;
    drawer.style.setProperty('--vaul-keyboard-inset', `${keyboardHeight}px`);
    drawer.style.setProperty('--vaul-keyboard-viewport-height', `${viewport.height}px`);
    drawer.setAttribute('data-vaul-keyboard-open', 'true');
    drawer.toggleAttribute('data-vaul-keyboard-compact', viewport.height < COMPACT_VIEWPORT_HEIGHT);
    activeOverlay?.setAttribute('data-vaul-keyboard-open', 'true');
  };

  syncViewport();
  viewport.addEventListener('resize', syncViewport);
  viewport.addEventListener('scroll', syncViewport);
  document.addEventListener('focusin', syncViewport);
  return () => {
    viewport.removeEventListener('resize', syncViewport);
    viewport.removeEventListener('scroll', syncViewport);
    document.removeEventListener('focusin', syncViewport);
    restore();
  };
};

interface UseKeyboardViewportParams extends KeyboardViewportParams {
  isEnabled: boolean;
}

const useKeyboardViewport = ({ isEnabled, drawerRef, overlayRef, keyboardIsOpen }: UseKeyboardViewportParams) => {
  useEffect(() => {
    if (!isEnabled) return;
    return bindKeyboardViewport({ drawerRef, overlayRef, keyboardIsOpen });
  }, [isEnabled, drawerRef, overlayRef, keyboardIsOpen]);
};

export { bindKeyboardViewport, useKeyboardViewport };
