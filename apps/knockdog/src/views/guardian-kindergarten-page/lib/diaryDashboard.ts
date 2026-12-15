import { addDays, formatDateKey } from '@shared/lib/calendar-date';

export const getDiaryMonthMessage = (count: number, previousCount: number) => {
  if (count === 0 || previousCount === 0) return '이번 달 첫 기록을 시작해봐요!';
  return count > previousCount ? '지난달보다 자주 쓰고 있어요!' : '오늘 하루도 기록해볼까요?';
};

// 조회한 기간의 첫날까지 이어졌을 때만 이전 달 말일부터 계속 계산한다.
export const countDiaryStreak = (
  dates: Set<string>,
  end: Date,
  start = new Date(end.getFullYear(), end.getMonth(), 1)
) => {
  let cursor = end;
  let count = 0;
  while (dates.has(formatDateKey(cursor))) {
    count++;
    cursor = addDays(cursor, -1);
    if (cursor < start) return { count, previousEnd: cursor };
  }
  return { count, previousEnd: null };
};
