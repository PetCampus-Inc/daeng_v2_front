import { describe, expect, test } from 'vitest';

import { resolveNoticeSchedule } from './resolveNoticeSchedule';

const DRAFT = { status: 'DRAFT', scheduledAt: null } as const;
const ITEM = { attendanceRecordSent: false, attendanceRecordStatus: null, scheduledAt: '17:00' };

describe('resolveNoticeSchedule', () => {
  test('상세가 초안이어도 등원목록에 예약 시각이 있으면 예약 상세를 연다', () => {
    expect(resolveNoticeSchedule(DRAFT, ITEM)).toEqual({ isScheduled: true, scheduledAt: '17:00' });
  });

  test('목록에 예약 상태만 있어도 예약 상세를 연다', () => {
    expect(
      resolveNoticeSchedule(DRAFT, { ...ITEM, attendanceRecordStatus: 'SCHEDULED', scheduledAt: null }).isScheduled
    ).toBe(true);
  });

  test('예약 변경 후 상세의 새 시각을 우선한다', () => {
    expect(resolveNoticeSchedule({ status: 'SCHEDULED', scheduledAt: '18:00' }, ITEM).scheduledAt).toBe('18:00');
  });

  test('발송이 끝나면 목록에 남은 예약 시각을 무시한다', () => {
    expect(resolveNoticeSchedule({ status: 'SENT', scheduledAt: null }, ITEM).isScheduled).toBe(false);
    expect(resolveNoticeSchedule(DRAFT, { ...ITEM, attendanceRecordSent: true }).isScheduled).toBe(false);
  });

  test('예약 정보가 없는 초안은 작성 화면을 연다', () => {
    expect(resolveNoticeSchedule(DRAFT, { ...ITEM, scheduledAt: null }).isScheduled).toBe(false);
  });
});
