import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bindKeyboardViewport } from './use-keyboard-viewport';

class TestViewport extends EventTarget {
  height = 667;
  scale = 1;
  offsetTop = 0;

  resize(height: number) {
    this.height = height;
    this.dispatchEvent(new Event('resize'));
  }
}

describe('bindKeyboardViewport', () => {
  const viewport = new TestViewport();
  let drawer: HTMLDivElement;
  let overlay: HTMLDivElement;
  let input: HTMLInputElement;
  let externalInput: HTMLInputElement;
  let keyboardIsOpen: { current: boolean };

  let unbind: (() => void) | undefined;

  const mount = () => {
    unbind = bindKeyboardViewport({ drawerRef: { current: drawer }, overlayRef: { current: overlay }, keyboardIsOpen });
  };

  beforeEach(() => {
    viewport.height = 667;
    viewport.scale = 1;
    viewport.offsetTop = 0;
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('innerHeight', 667);
    drawer = document.createElement('div');
    drawer.setAttribute('data-vaul-drawer', '');
    drawer.style.maxHeight = '500px';
    overlay = document.createElement('div');
    input = document.createElement('input');
    externalInput = document.createElement('input');
    drawer.append(input);
    document.body.append(drawer, overlay, externalInput);
    keyboardIsOpen = { current: false };
  });

  afterEach(() => {
    unbind?.();
    unbind = undefined;
    drawer.remove();
    overlay.remove();
    externalInput.remove();
    vi.unstubAllGlobals();
  });

  it('uses the current viewport difference and restores keyboard geometry', () => {
    mount();
    input.focus();
    vi.stubGlobal('innerHeight', 517);
    viewport.offsetTop = 150;
    viewport.resize(363);

    expect(keyboardIsOpen.current).toBe(true);
    expect(drawer.style.getPropertyValue('--vaul-keyboard-inset')).toBe('154px');
    expect(drawer.style.getPropertyValue('--vaul-keyboard-viewport-height')).toBe('363px');
    expect(drawer.hasAttribute('data-vaul-keyboard-compact')).toBe(true);
    expect(overlay.hasAttribute('data-vaul-keyboard-open')).toBe(true);

    vi.stubGlobal('innerHeight', 667);
    viewport.resize(667);
    expect(keyboardIsOpen.current).toBe(false);
    expect(drawer.style.getPropertyValue('--vaul-keyboard-inset')).toBe('');
    expect(drawer.style.maxHeight).toBe('500px');
    expect(drawer.hasAttribute('data-vaul-keyboard-compact')).toBe(false);
    expect(overlay.hasAttribute('data-vaul-keyboard-open')).toBe(false);
  });

  it('ignores external inputs, radio inputs and viewport zoom', () => {
    mount();
    externalInput.focus();
    viewport.resize(363);
    expect(keyboardIsOpen.current).toBe(false);

    input.type = 'radio';
    input.focus();
    expect(keyboardIsOpen.current).toBe(false);

    input.type = 'text';
    viewport.scale = 2;
    viewport.resize(300);
    expect(keyboardIsOpen.current).toBe(false);
  });

  it('leaves the parent drawer alone when a nested drawer receives input focus', () => {
    const nestedDrawer = document.createElement('div');
    nestedDrawer.setAttribute('data-vaul-drawer', '');
    const nestedInput = document.createElement('input');
    nestedDrawer.append(nestedInput);
    drawer.append(nestedDrawer);
    mount();

    input.focus();
    viewport.resize(363);
    expect(keyboardIsOpen.current).toBe(true);

    nestedInput.focus();
    expect(keyboardIsOpen.current).toBe(false);
    expect(drawer.hasAttribute('data-vaul-keyboard-open')).toBe(false);
  });

  it('cleans up after a textarea closes while the keyboard is open', () => {
    const textarea = document.createElement('textarea');
    drawer.append(textarea);
    mount();
    textarea.focus();
    viewport.resize(350);
    expect(keyboardIsOpen.current).toBe(true);

    unbind?.();
    unbind = undefined;
    expect(keyboardIsOpen.current).toBe(false);
    expect(drawer.hasAttribute('data-vaul-keyboard-open')).toBe(false);
    expect(overlay.hasAttribute('data-vaul-keyboard-open')).toBe(false);
    viewport.resize(300);
    expect(keyboardIsOpen.current).toBe(false);
  });
});
