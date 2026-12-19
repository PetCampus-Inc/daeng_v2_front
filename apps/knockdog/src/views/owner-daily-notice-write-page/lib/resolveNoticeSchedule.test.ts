import { describe, expect, test } from 'vitest';

import { toAttendanceCheckinoutToday } from '@entities/owner-attendance-checkinout';

import { clearCanceledSchedule, resolveNoticeSchedule } from './resolveNoticeSchedule';

const DRAFT = { status: 'DRAFT', scheduledAt: null } as const;
const ITEM = { attendanceRecordSent: false, attendanceRecordStatus: null, scheduledAt: '17:00' };

describe('resolveNoticeSchedule', () => {
  test('상세가 초안이어도 등원목록에 예약 시각이 있으면 예약 상세를 연다', () => {
    expect(resolveNoticeSchedule(DRAFT, ITEM)).toMatchObject({ isScheduled: true, scheduledAt: '17:00' });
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

  test('목록이 발송 완료이면 이전 예약 상세보다 우선한다', () => {
    const record = { status: 'SCHEDULED', scheduledAt: '18:00' } as const;
    const sent = { hasSentRecord: true, isScheduled: false, scheduledAt: null };
    expect(resolveNoticeSchedule(record, { ...ITEM, attendanceRecordSent: true })).toEqual(sent);
    expect(resolveNoticeSchedule(record, { ...ITEM, attendanceRecordStatus: 'SENT' })).toEqual(sent);
  });

  test('취소 직후 목록 재조회 전에도 해당 원생만 초안으로 저장할 수 있다', () => {
    const items = [1, 2].map((petId) => ({
      ...ITEM,
      petId,
      name: '콩이',
      breed: null,
      gender: null,
      weight: null,
      profileImage: null,
      status: 'CHECKED_IN',
      attendanceRecordStatus: 'SCHEDULED',
    }));
    const updated = clearCanceledSchedule({ items }, '1');
    const [canceled, other] = toAttendanceCheckinoutToday(updated).items;
    expect(canceled?.attendanceRecordStatus).toBe('DRAFT');
    expect(resolveNoticeSchedule(DRAFT, canceled)).toEqual({
      hasSentRecord: false,
      isScheduled: false,
      scheduledAt: null,
    });
    expect(resolveNoticeSchedule(DRAFT, other).isScheduled).toBe(true);
    expect(resolveNoticeSchedule({ status: 'SCHEDULED', scheduledAt: '19:00' }, canceled).isScheduled).toBe(true);
  });

  test('예약 정보가 없는 초안은 작성 화면을 연다', () => {
    expect(resolveNoticeSchedule(DRAFT, { ...ITEM, scheduledAt: null }).isScheduled).toBe(false);
  });
});
