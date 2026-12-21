import { describe, expect, it } from 'vitest';
import { getDiaryMonthMessage } from './diaryDashboard';

describe('이번 달 일기', () => {
  it.each([
    [0, 3],
    [0, 0],
  ])('이번 달 %i편, 지난달 %i편이면 첫 기록을 안내한다', (count, previous) => {
    expect(getDiaryMonthMessage(count, previous)).toBe('이번 달 첫 기록을 시작해봐요!');
  });
  it('지난달보다 많이 쓴 경우만 비교 문구를 표시한다', () => {
    expect(getDiaryMonthMessage(4, 3)).toBe('지난달보다 자주 쓰고 있어요!');
    expect(getDiaryMonthMessage(3, 3)).toBe('오늘 하루도 기록해볼까요?');
    expect(getDiaryMonthMessage(1, 3)).toBe('오늘 하루도 기록해볼까요?');
  });
});
