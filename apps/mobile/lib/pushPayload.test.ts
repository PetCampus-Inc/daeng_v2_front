import { describe, expect, it } from 'vitest';

import { resolvePushDestination } from './pushPayload';

describe('홀딩 설정 푸시 이동', () => {
  it('FCM 문자열 payload의 강아지를 예약 탭에서 선택한다', () => {
    expect(
      resolvePushDestination({
        data: { payloadVersion: '1', type: 'PET_TICKET_HOLD_CREATED', petId: '12' },
      })
    ).toEqual({
      kind: 'guardianReservation',
      petId: '12',
      dedupeKey: 'PET_TICKET_HOLD_CREATED:12',
    });
  });

  it('강아지 ID가 없어도 예약 탭으로 이동한다', () => {
    expect(resolvePushDestination({ payloadVersion: 1, type: 'PET_TICKET_HOLD_CREATED' })).toEqual({
      kind: 'guardianReservation',
      petId: undefined,
      dedupeKey: 'PET_TICKET_HOLD_CREATED:all',
    });
  });
});

describe('문의 답변 푸시 이동', () => {
  it('FCM 문자열 payload의 문의 상세로 이동한다', () => {
    expect(resolvePushDestination({ data: { payloadVersion: '1', type: 'INQUIRY_REPLIED', inquiryId: '7' } })).toEqual({
      kind: 'inquiryDetail',
      inquiryId: '7',
      dedupeKey: 'INQUIRY_REPLIED:7',
    });
  });

  it('문의 번호가 없으면 기본 화면으로 이동한다', () => {
    expect(resolvePushDestination({ payloadVersion: '1', type: 'INQUIRY_REPLIED' })).toEqual({ kind: 'fallback' });
  });
});

describe('받은 킁킁 푸시 이동', () => {
  it.each([
    ['NEIGHBOR_KNOCK', { knockId: '12' }, '12'],
    ['NEIGHBOR_KNOCK_BATCH', { windowId: '34' }, '34'],
  ])('%s 수신 시 받은 킁킁으로 이동한다', (type, id, expectedId) => {
    expect(resolvePushDestination({ data: { payloadVersion: '1', type, ...id } })).toEqual({
      kind: 'receivedNeighborKnocks',
      dedupeKey: `${type}:${expectedId}`,
    });
  });
});

describe('알림장 댓글 수신 대상', () => {
  const payload = { petId: 12, schoolId: 1, date: '2026-12-05', attendanceRecordId: 21, commentId: 31 };
  const resolve = (audience?: string) =>
    resolvePushDestination({
      data: { payloadVersion: '1', type: 'ATTENDANCE_COMMENT_CREATED', audience, payload: JSON.stringify(payload) },
    });
  it.each(['OWNER', 'GUARDIAN'])('%s의 알림장과 댓글을 지정한다', (audience) => {
    expect(resolve(audience)).toMatchObject({
      kind: 'attendanceComment',
      audience,
      petId: '12',
      schoolId: '1',
      date: '2026-12-05',
      attendanceRecordId: '21',
      commentId: '31',
    });
  });
  it('수신자가 없으면 임의로 역할을 선택하지 않는다', () => expect(resolve()).toEqual({ kind: 'fallback' }));
});
