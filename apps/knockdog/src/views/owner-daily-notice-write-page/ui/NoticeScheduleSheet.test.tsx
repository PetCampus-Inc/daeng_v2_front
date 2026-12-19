// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { NoticeScheduleSheet } from './NoticeScheduleSheet';

vi.mock('@shared/ui/wheel-picker', () => ({ WheelPicker: () => null }));
vi.mock('@knockdog/ui', () => ({ Icon: () => null, ActionButton: () => null }));
vi.mock('@shared/ui/bottom-sheet', () => ({
  BottomSheet: {
    Root: ({ children }: { children: React.ReactNode }) => children,
    Portal: 'div',
    Overlay: 'div',
    Body: 'div',
    Handle: 'div',
    Title: 'h2',
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('시간 칩과 직접 선택을 번갈아 누르면 마지막으로 선택한 칩만 활성화된다', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-19T09:00:00+09:00'));
  render(<NoticeScheduleSheet isOpen isPending={false} onClose={vi.fn()} onConfirm={vi.fn()} />);

  const preset = screen.getByRole('button', { name: '오전 9:30' });
  const custom = screen.getByRole('button', { name: '직접 선택' });
  fireEvent.click(preset);
  expect(screen.getByRole('button', { pressed: true })).toBe(preset);
  fireEvent.click(custom);
  expect(screen.getByRole('button', { pressed: true })).toBe(custom);
  fireEvent.click(preset);
  expect(screen.getByRole('button', { pressed: true })).toBe(preset);
});
