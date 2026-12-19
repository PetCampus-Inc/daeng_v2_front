import type { AttendanceCheckinoutTodayDto, AttendanceCheckinoutTodayItem } from '@entities/owner-attendance-checkinout';
import type { AttendanceRecord } from '@entities/owner-attendance-record';
import { toScheduleClockLabel } from '@shared/lib/owner-notice-schedule/noticeSchedule';

const resolveNoticeSchedule = (
  record: Pick<AttendanceRecord, 'status' | 'scheduledAt'> | null | undefined,
  item?: Pick<AttendanceCheckinoutTodayItem, 'attendanceRecordSent' | 'attendanceRecordStatus' | 'scheduledAt'>
) => {
  const hasSentRecord = record?.status === 'SENT' || item?.attendanceRecordSent || item?.attendanceRecordStatus === 'SENT';
  if (hasSentRecord) return { hasSentRecord, isScheduled: false, scheduledAt: null };

  const scheduledAt = record?.scheduledAt ?? item?.scheduledAt ?? null;
  const isScheduled =
    record?.status === 'SCHEDULED' ||
    item?.attendanceRecordStatus === 'SCHEDULED' ||
    toScheduleClockLabel(scheduledAt) !== null;

  return { hasSentRecord, isScheduled, scheduledAt };
};

const clearCanceledSchedule = (data: AttendanceCheckinoutTodayDto, petId: string): AttendanceCheckinoutTodayDto => ({
  ...data,
  items: data.items?.map((item) =>
    String(item.petId) === petId && !item.attendanceRecordSent && item.attendanceRecordStatus !== 'SENT'
      ? { ...item, attendanceRecordStatus: 'DRAFT', scheduledAt: null }
      : item
  ),
});

export { clearCanceledSchedule, resolveNoticeSchedule };
