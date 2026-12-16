import type { AttendanceRecordDto, AttendanceRecordPayload } from '../model/attendanceRecord';

import { api, ApiError, type ApiResponse } from '@shared/api';

const ATTENDANCE_RECORDS_PATH = 'attendance-records';

interface GetAttendanceRecordParams {
  petId: string;
  date?: string;
}

/** `GET` - 등하원기록 단건 조회 (date 생략 시 오늘) */
async function getAttendanceRecord({ petId, date }: GetAttendanceRecordParams) {
  try {
    return await api
      .get(`${ATTENDANCE_RECORDS_PATH}/${petId}`, {
        searchParams: date ? { date } : undefined,
      })
      .json<ApiResponse<AttendanceRecordDto | null>>();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return {
        status: 404,
        code: 'NOT_FOUND',
        message: '',
        data: null,
      } satisfies ApiResponse<AttendanceRecordDto | null>;
    }

    throw error;
  }
}

/** `POST` - 등하원기록 임시저장 */
function postAttendanceRecordDraft(payload: AttendanceRecordPayload) {
  return api.post(ATTENDANCE_RECORDS_PATH, { json: payload }).json<ApiResponse<AttendanceRecordDto | null>>();
}

/** `POST` - 등하원기록 발송 (초안 없으면 생성 발송, 발송된 기록은 재발송) */
interface PostAttendanceRecordSendParams {
  payload: AttendanceRecordPayload;
  idempotencyKey: string;
}

function postAttendanceRecordSend({ payload, idempotencyKey }: PostAttendanceRecordSendParams) {
  return api
    .post(`${ATTENDANCE_RECORDS_PATH}/send`, {
      json: payload,
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    })
    .json<ApiResponse<AttendanceRecordDto | null>>();
}

interface PostAttendanceRecordReserveParams {
  payload: AttendanceRecordPayload;
  /** `HH:mm` */
  scheduledTime: string;
}

/** `POST` - 당일 예약. 이미 예약된 알림장이면 내용과 시각을 바꾼다. */
function postAttendanceRecordReserve({ payload, scheduledTime }: PostAttendanceRecordReserveParams) {
  return api
    .post(`${ATTENDANCE_RECORDS_PATH}/reserve`, {
      json: { ...payload, scheduledTime },
    })
    .json<ApiResponse<AttendanceRecordDto | null>>();
}

interface DeleteAttendanceRecordScheduleParams {
  petId: string;
  date: string;
}

/** `DELETE` - 예약 취소. 알림장은 임시저장으로 돌아간다. */
function deleteAttendanceRecordSchedule({ petId, date }: DeleteAttendanceRecordScheduleParams) {
  return api
    .delete(`${ATTENDANCE_RECORDS_PATH}/${petId}/schedule`, {
      searchParams: { date },
    })
    .json<ApiResponse<AttendanceRecordDto | null>>();
}

interface GetAttendanceRecordDatesParams {
  petId: string;
  from: string;
  to: string;
}

/** `GET` - 기간 내 발송된 등하원기록이 존재하는 날짜 조회 */
async function getAttendanceRecordDates({ petId, from, to }: GetAttendanceRecordDatesParams) {
  return api
    .get(`${ATTENDANCE_RECORDS_PATH}/${petId}/dates`, {
      searchParams: { from, to },
    })
    .json<ApiResponse<{ dates: number[][] }>>();
}

export {
  deleteAttendanceRecordSchedule,
  getAttendanceRecord,
  getAttendanceRecordDates,
  postAttendanceRecordDraft,
  postAttendanceRecordReserve,
  postAttendanceRecordSend,
};
export type { DeleteAttendanceRecordScheduleParams, PostAttendanceRecordReserveParams, PostAttendanceRecordSendParams };
