// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GuardianDiaryDashboard } from './GuardianDiaryDashboard';

const months = vi.hoisted(() => new Map<string, string[]>());
vi.mock('@entities/guardian-diary', () => ({
  useGuardianDiaryMonthQuery: ({ petId, yearMonth }: { petId: string; yearMonth: string }) => ({
    data: (months.get(petId + yearMonth) ?? []).map((date) => ({ date, id: date })),
  }),
}));

afterEach(() => {
  cleanup();
  months.clear();
});

test('오늘 미작성 시 어제까지의 연속 기록을 유지하고 강아지별로 집계한다', () => {
  months.set('a2026-06', ['2026-06-14', '2026-06-15', '2026-06-16']);
  const today = new Date(2026, 5, 17);
  const { rerender } = render(<GuardianDiaryDashboard petId='a' today={today} />);
  expect(screen.getByText('3일')).toBeTruthy();
  expect(screen.getByText('3편')).toBeTruthy();
  rerender(<GuardianDiaryDashboard petId='b' today={today} />);
  expect(screen.getByText('0일')).toBeTruthy();
  expect(screen.getByText('0편')).toBeTruthy();
});

test('월초에는 이번 달 작성 수와 별개로 지난달 이전까지 연속 기록을 계산한다', () => {
  months.set(
    'a2024-02',
    Array.from({ length: 29 }, (_, index) => '2024-02-' + String(index + 1).padStart(2, '0'))
  );
  months.set('a2024-01', ['2024-01-31']);
  render(<GuardianDiaryDashboard petId='a' today={new Date(2024, 2, 1)} />);
  expect(screen.getByText('30일')).toBeTruthy();
  expect(screen.getByText('0편')).toBeTruthy();
});

test('오늘 작성한 일기를 포함하고 하루가 비면 더 이전 일기는 합산하지 않는다', () => {
  months.set('a2026-06', ['2026-06-14', '2026-06-16', '2026-06-17']);
  render(<GuardianDiaryDashboard petId='a' today={new Date(2026, 5, 17)} />);
  expect(screen.getByText('2일')).toBeTruthy();
});
