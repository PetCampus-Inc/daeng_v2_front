import { api, type ApiResponse } from '@shared/api';

const ATTENDANCE_SNACKS_PATH = 'owner/attendance-snacks';

/** `GET` - 저장된 간식. 최근 사용순, 최대 30개 */
function getAttendanceSnacks() {
  return api.get(ATTENDANCE_SNACKS_PATH).json<ApiResponse<unknown>>();
}

/** `DELETE` - 저장된 간식 삭제 */
function deleteAttendanceSnack(snackId: string) {
  return api.delete(`${ATTENDANCE_SNACKS_PATH}/${snackId}`).json<ApiResponse<unknown>>();
}

export { deleteAttendanceSnack, getAttendanceSnacks };
