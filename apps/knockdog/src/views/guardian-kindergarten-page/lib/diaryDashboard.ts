export const getDiaryMonthMessage = (count: number, previousCount: number) => {
  if (count === 0) return '이번 달 첫 기록을 시작해봐요!';
  if (previousCount === 0) return '이번 달도 꾸준히 기록하고 있어요!';
  return count > previousCount ? '지난달보다 자주 쓰고 있어요!' : '오늘 하루도 기록해볼까요?';
};
