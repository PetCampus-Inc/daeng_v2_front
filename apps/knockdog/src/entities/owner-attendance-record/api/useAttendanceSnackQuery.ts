import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { deleteAttendanceSnack, getAttendanceSnacks } from './attendanceSnack';
import { toAttendanceSnacks } from '../model/attendanceSnack';

const OWNER_ATTENDANCE_SNACKS_QUERY_KEY = 'ownerAttendanceSnacks';

const ownerAttendanceSnacksQueryKey = [OWNER_ATTENDANCE_SNACKS_QUERY_KEY] as const;

function useAttendanceSnacksQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ownerAttendanceSnacksQueryKey,
    queryFn: getAttendanceSnacks,
    select: (response) => toAttendanceSnacks(response.data),
    enabled,
  });
}

function useAttendanceSnackMutation() {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: deleteAttendanceSnack,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ownerAttendanceSnacksQueryKey });
    },
  });

  return { deleteMutation };
}

export {
  OWNER_ATTENDANCE_SNACKS_QUERY_KEY,
  ownerAttendanceSnacksQueryKey,
  useAttendanceSnackMutation,
  useAttendanceSnacksQuery,
};
