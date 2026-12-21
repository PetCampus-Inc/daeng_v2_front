import { useMutation } from '@tanstack/react-query';

import {
  deleteAttendanceRecordSchedule,
  postAttendanceRecordDraft,
  postAttendanceRecordReserve,
  postAttendanceRecordSend,
} from './attendanceRecord';

function useAttendanceRecordMutation() {
  const draftMutation = useMutation({
    mutationFn: postAttendanceRecordDraft,
  });

  const sendMutation = useMutation({
    mutationFn: postAttendanceRecordSend,
  });

  const reserveMutation = useMutation({
    mutationFn: postAttendanceRecordReserve,
  });

  const cancelScheduleMutation = useMutation({
    mutationFn: deleteAttendanceRecordSchedule,
  });

  return {
    draftMutation,
    sendMutation,
    reserveMutation,
    cancelScheduleMutation,
  };
}

export { useAttendanceRecordMutation };
