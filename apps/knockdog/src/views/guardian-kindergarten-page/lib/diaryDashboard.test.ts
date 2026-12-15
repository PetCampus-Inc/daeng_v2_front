import { describe, expect, it } from 'vitest';
import { countDiaryStreak, getDiaryMonthMessage } from './diaryDashboard';

describe('이번 달 일기', () => {
  it.each([
    [0, 3],
    [2, 0],
  ])('이번 달 %i편, 지난달 %i편이면 첫 기록을 안내한다', (count, previous) => {
    expect(getDiaryMonthMessage(count, previous)).toBe('이번 달 첫 기록을 시작해봐요!');
  });
  it('지난달보다 많이 쓴 경우만 비교 문구를 표시한다', () => {
    expect(getDiaryMonthMessage(4, 3)).toBe('지난달보다 자주 쓰고 있어요!');
    expect(getDiaryMonthMessage(3, 3)).toBe('오늘 하루도 기록해볼까요?');
    expect(getDiaryMonthMessage(1, 3)).toBe('오늘 하루도 기록해볼까요?');
  });
});

describe('연속 기록', () => {
  it('연도를 넘어 이어지는 기록은 빈 날이 나오면 멈춘다', () => {
    const dates = new Set(['2025-12-28', '2025-12-30', '2025-12-31', '2026-01-01']);
    expect(countDiaryStreak(dates, new Date(2026, 0, 1), new Date(2025, 11, 1))).toEqual({
      count: 3,
      previousEnd: null,
    });
  });
  it('윤년 2월 내내 작성했다면 1월 말까지 확인한다', () => {
    const dates = new Set(Array.from({ length: 29 }, (_, index) => '2024-02-' + String(index + 1).padStart(2, '0')));
    expect(countDiaryStreak(dates, new Date(2024, 1, 29))).toEqual({ count: 29, previousEnd: new Date(2024, 0, 31) });
  });
});
