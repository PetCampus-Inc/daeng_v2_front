import type { AttendanceCheckinoutTodayItem } from '@entities/owner-attendance-checkinout';
import type { AttendanceRecord } from '@entities/owner-attendance-record';
import { toScheduleClockLabel } from '@shared/lib/owner-notice-schedule/noticeSchedule';

const resolveNoticeSchedule = (
  record: Pick<AttendanceRecord, 'status' | 'scheduledAt'> | null | undefined,
  item?: Pick<AttendanceCheckinoutTodayItem, 'attendanceRecordSent' | 'attendanceRecordStatus' | 'scheduledAt'>
) => {
  if (record?.status === 'SENT') return { isScheduled: false, scheduledAt: null };

  const isListSent = item?.attendanceRecordSent || item?.attendanceRecordStatus === 'SENT';
  const listTime = isListSent ? null : item?.scheduledAt;
  const scheduledAt = record?.scheduledAt ?? listTime ?? null;
  const isScheduled =
    record?.status === 'SCHEDULED' ||
    (!isListSent && item?.attendanceRecordStatus === 'SCHEDULED') ||
    toScheduleClockLabel(scheduledAt) !== null;

  return { isScheduled, scheduledAt };
};

export { resolveNoticeSchedule };
