import { expect, test } from 'vitest';

import { toSchoolReview, toSchoolReviewSummary } from './schoolReview';

test.each([
  [true, true],
  [false, false],
  [null, null],
  [undefined, null],
])('리뷰 연결 상태 %s를 %s로 변환한다', (status, expected) => {
  const review = toSchoolReview({ id: 1, isCurrentlyAttending: status });

  expect(review?.isCurrentlyAttending).toBe(expected);
});

test.each([
  ['RECEIVED', 'RECEIVED'],
  ['NO_ACTION', 'NO_ACTION'],
  [null, null],
  [undefined, null],
])('내 신고 처리 상태 %s를 %s로 변환하고 reportedByMe는 유지한다', (status, expected) => {
  const review = toSchoolReview({ id: 1, reportedByMe: true, myReportStatus: status });

  expect(review?.myReportStatus).toBe(expected);
  expect(review?.reportedByMe).toBe(true);
});

test('리뷰 요약의 aiSummary가 null이면 요약 없음으로 변환한다', () => {
  expect(toSchoolReviewSummary({ totalCount: 2, aiSummary: null }).aiSummary).toBeNull();
  expect(toSchoolReviewSummary({ totalCount: 2 }).aiSummary).toBeNull();
});

test('AI 요약 문장이 비어 있으면 요약 없음으로 본다', () => {
  const { aiSummary } = toSchoolReviewSummary({ aiSummary: { lines: ['  ', null], reviewCount: 3 } });

  expect(aiSummary).toBeNull();
});

test('AI 요약 문장은 공백을 정리하고 최대 3줄까지만 남긴다', () => {
  const { aiSummary } = toSchoolReviewSummary({
    aiSummary: { lines: [' 하나 ', '', '둘', '셋', '넷'], reviewCount: 4, generatedAt: '2026-12-01T00:00:00Z' },
  });

  expect(aiSummary?.lines).toEqual(['하나', '둘', '셋']);
  expect(aiSummary?.reviewCount).toBe(4);
});
