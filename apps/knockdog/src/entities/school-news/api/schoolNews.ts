import {
  SCHOOL_NEWS_PAGE_SIZE,
  schoolNewsReadersSchema,
  type SchoolNewsCreatedDto,
  type SchoolNewsDraftDto,
  type SchoolNewsItemDto,
  type SchoolNewsListDto,
  type SchoolNewsReadersDto,
  type SchoolNewsUploadFileRequest,
  type SchoolNewsUploadUrlResponseDto,
  type SchoolNewsWriteRequest,
} from '../model/schoolNews';

import { api, ApiError, type ApiResponse } from '@shared/api';

interface GetSchoolNewsParams {
  schoolId: number;
  cursor?: number;
  size?: number;
}

interface GetSchoolNewsSearchParams extends GetSchoolNewsParams {
  keyword: string;
}

/** `GET` - 유치원 메인 소식 미리보기 */
function getSchoolNewsPreview(schoolId: number) {
  return api.get(`schools/${schoolId}/news/preview`).json<ApiResponse<SchoolNewsListDto>>();
}

/** `GET` - 유치원 소식 목록*/
function getSchoolNews({ schoolId, cursor, size = SCHOOL_NEWS_PAGE_SIZE }: GetSchoolNewsParams) {
  return api
    .get(`schools/${schoolId}/news`, {
      searchParams: {
        size,
        ...(cursor === undefined ? {} : { cursor }),
      },
    })
    .json<ApiResponse<SchoolNewsListDto>>();
}

/** `GET` - 유치원 소식 제목·본문 검색 */
function getSchoolNewsSearch({
  schoolId,
  keyword,
  cursor,
  size = SCHOOL_NEWS_PAGE_SIZE,
}: GetSchoolNewsSearchParams) {
  return api
    .get(`schools/${schoolId}/news/search`, {
      searchParams: {
        keyword,
        size,
        ...(cursor === undefined ? {} : { cursor }),
      },
    })
    .json<ApiResponse<SchoolNewsListDto>>();
}

interface PostSchoolNewsParams {
  schoolId: number;
  idempotencyKey: string;
  body: SchoolNewsWriteRequest;
}

/** `POST` - 소식 이미지 업로드 URL 발급 */
function postSchoolNewsImageUploadUrls(schoolId: number, files: SchoolNewsUploadFileRequest[]) {
  return api
    .post(`schools/${schoolId}/news/images/upload-urls`, {
      json: { files },
    })
    .json<ApiResponse<SchoolNewsUploadUrlResponseDto>>();
}

interface PutSchoolNewsParams extends PostSchoolNewsParams {
  newsId: number;
}

/** `POST` - 유치원 소식 등록. 같은 Idempotency-Key 재시도는 최초 성공 응답 */
function postSchoolNews({ schoolId, idempotencyKey, body }: PostSchoolNewsParams) {
  return api
    .post(`schools/${schoolId}/news`, {
      json: body,
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    })
    .json<ApiResponse<SchoolNewsCreatedDto>>();
}

/** `PUT` - 유치원 소식 수정. 같은 Idempotency-Key 재시도는 최초 성공 응답 */
function putSchoolNews({ schoolId, newsId, idempotencyKey, body }: PutSchoolNewsParams) {
  return api
    .put(`schools/${schoolId}/news/${newsId}`, {
      json: body,
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    })
    .json<ApiResponse<SchoolNewsCreatedDto>>();
}

interface PutSchoolNewsNoticeParams {
  schoolId: number;
  newsId: number;
  notice: boolean;
}

const putSchoolNewsNotice = ({ schoolId, newsId, notice }: PutSchoolNewsNoticeParams) =>
  api
    .put(`schools/${schoolId}/news/${newsId}/notice`, { json: { notice } })
    .json<ApiResponse<SchoolNewsItemDto>>();

type SchoolNewsViewer = 'OWNER' | 'GUARDIAN';

interface GetSchoolNewsDetailParams {
  schoolId: number;
  newsId: number;
  viewer: SchoolNewsViewer;
}

/** `GET` - 유치원 소식 상세. 겸용 계정은 보호자 모드에서만 읽음 처리됨 */
const getSchoolNewsDetail = async ({ schoolId, newsId, viewer }: GetSchoolNewsDetailParams) => {
  try {
    return await api
      .get(`schools/${schoolId}/news/${newsId}`, { searchParams: { viewer } })
      .json<ApiResponse<SchoolNewsItemDto | null>>();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return {
        status: 404,
        code: 'NOT_FOUND',
        message: '',
        data: null,
      } satisfies ApiResponse<SchoolNewsItemDto | null>;
    }

    throw error;
  }
};

/** `GET` - 원장용 소식 보호자 읽음 현황. readAt이 없으면 안 읽음 */
async function getSchoolNewsReaders({ schoolId, newsId }: { schoolId: number; newsId: number }) {
  const response = await api
    .get(`schools/${schoolId}/news/${newsId}/readers`)
    .json<ApiResponse<SchoolNewsReadersDto>>();

  return { ...response, data: schoolNewsReadersSchema.parse(response.data) };
}

/** `POST` - 소식 알림을 보호자 1명에게 전송 */
function postSchoolNewsReminder({
  schoolId,
  newsId,
  guardianId,
}: {
  schoolId: number;
  newsId: number;
  guardianId: number;
}) {
  return api
    .post(`schools/${schoolId}/news/${newsId}/reminders`, {
      json: { guardianId },
    })
    .json<ApiResponse<null>>();
}

/** `DELETE` - 유치원 소식 삭제 */
function deleteSchoolNews({ schoolId, newsId }: { schoolId: number; newsId: number }) {
  return api.delete(`schools/${schoolId}/news/${newsId}`).json<ApiResponse<null>>();
}

/** newsId가 없으면 등록 초안, 있으면 해당 소식 수정 초안 */
function schoolNewsDraftPath(schoolId: number, newsId?: number) {
  return newsId == null ? `schools/${schoolId}/news/draft` : `schools/${schoolId}/news/${newsId}/draft`;
}

/** `PUT` - 소식 임시저장. newsId가 있으면 수정 초안 */
function putSchoolNewsDraft({
  schoolId,
  newsId,
  body,
}: {
  schoolId: number;
  newsId?: number;
  body: SchoolNewsWriteRequest;
}) {
  return api.put(schoolNewsDraftPath(schoolId, newsId), { json: body }).json<ApiResponse<null>>();
}

/** `DELETE` - 소식 임시저장 삭제, 초안이 없으면 무시 */
async function deleteSchoolNewsDraft(schoolId: number, newsId?: number) {
  try {
    const response = await api.delete(schoolNewsDraftPath(schoolId, newsId));
    return response.status === 204 ? null : await response.json<ApiResponse<null>>();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** `GET` - 소식 임시저장 조회, 저장된 초안이 없으면 null */
async function getSchoolNewsDraft(schoolId: number, newsId?: number) {
  try {
    const response = await api.get(schoolNewsDraftPath(schoolId, newsId));
    if (response.status === 204) return null;

    return (await response.json<ApiResponse<SchoolNewsDraftDto | null>>()).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export {
  deleteSchoolNews,
  deleteSchoolNewsDraft,
  getSchoolNews,
  getSchoolNewsSearch,
  getSchoolNewsDetail,
  getSchoolNewsPreview,
  getSchoolNewsDraft,
  getSchoolNewsReaders,
  postSchoolNews,
  postSchoolNewsReminder,
  postSchoolNewsImageUploadUrls,
  putSchoolNews,
  putSchoolNewsDraft,
  putSchoolNewsNotice,
  type SchoolNewsViewer,
};
