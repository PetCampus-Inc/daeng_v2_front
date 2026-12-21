import { describe, expect, test } from 'vitest';

import {
  createNoticeWriteDateFromQuery,
  getNoticeWriteDateKey,
  isPastNoticeWriteDate,
} from '@views/owner-daily-notice-write-page/lib/formatNoticeWriteDate';

describe('알림장 작성 날짜', () => {
  test('쿼리의 대상 날짜를 작성 화면 날짜로 쓰고 지난 날짜는 구분한다', () => {
    expect(createNoticeWriteDateFromQuery('2026-12-16').dateKey).toBe('2026-12-16');
    expect(createNoticeWriteDateFromQuery('2026-02-31').dateKey).toBe(getNoticeWriteDateKey());
    expect(createNoticeWriteDateFromQuery(null).dateKey).toBe(getNoticeWriteDateKey());
    expect(isPastNoticeWriteDate('2020-01-01')).toBe(true);
    expect(isPastNoticeWriteDate(getNoticeWriteDateKey())).toBe(false);
  });
});
