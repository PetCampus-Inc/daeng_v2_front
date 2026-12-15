// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { GuardianDiaryDashboard } from './GuardianDiaryDashboard';

const summary = vi.hoisted(() => vi.fn());
vi.mock('@entities/guardian-diary', () => ({ useGuardianDiarySummaryQuery: summary }));
afterEach(cleanup);
test('월을 넘는 연속 작성일은 서버 집계를 사용한다', () => {
  summary.mockReturnValue({ data: { thisMonthCount: 0, lastMonthCount: 29, streakDays: 30, writtenToday: false } });
  render(<GuardianDiaryDashboard petId='a' />);
  expect(summary).toHaveBeenCalledWith('a');
  expect(screen.getByText('30일')).toBeTruthy();
  expect(screen.getByText('0편')).toBeTruthy();
  expect(screen.getByText('오늘도 기록을 이어가요!')).toBeTruthy();
});
test('오늘 작성했으면 다음 목표를 보여준다', () => {
  summary.mockReturnValue({ data: { thisMonthCount: 4, lastMonthCount: 3, streakDays: 2, writtenToday: true } });
  render(<GuardianDiaryDashboard petId='b' />);
  expect(screen.getByText('내일도 쓰면 3일째!')).toBeTruthy();
  expect(screen.getByText('지난달보다 자주 쓰고 있어요!')).toBeTruthy();
});
test('로딩 중에는 0으로 표시하지 않는다', () => {
  summary.mockReturnValue({});
  render(<GuardianDiaryDashboard petId='a' />);
  expect(screen.getAllByText('—')).toHaveLength(2);
});
