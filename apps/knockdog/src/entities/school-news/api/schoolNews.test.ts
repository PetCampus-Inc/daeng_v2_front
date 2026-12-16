import { beforeEach, expect, test, vi } from 'vitest';

import { toSchoolNewsReaders } from '../model/schoolNews';
import { getSchoolNewsDraft, getSchoolNewsReaders, putSchoolNewsNotice } from './schoolNews';

const { get, put } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@shared/api', () => ({ api: { get, put } }));

beforeEach(() => vi.resetAllMocks());

test.each([true, false])('공지 상태 %s를 전용 API로 전송한다', async (notice) => {
  put.mockReturnValue({ json: async () => ({ data: { notice } }) });

  await expect(putSchoolNewsNotice({ schoolId: 1, newsId: 2, notice })).resolves.toEqual({
    data: { notice },
  });
  expect(put).toHaveBeenCalledExactlyOnceWith('schools/1/news/2/notice', { json: { notice } });
});

test.each([
  [undefined, 'schools/1/news/draft'],
  [2, 'schools/1/news/2/draft'],
])('빈 초안 응답이면 JSON을 파싱하지 않는다', async (newsId, path) => {
  const json = vi.fn();
  get.mockResolvedValue({ status: 204, json });

  await expect(getSchoolNewsDraft(1, newsId)).resolves.toBeNull();
  expect(get).toHaveBeenCalledWith(path);
  expect(json).not.toHaveBeenCalled();
});

test('이전에 알림을 받은 보호자의 상태를 유지한다', async () => {
  get.mockReturnValue({
    json: async () => ({
      data: { readers: [{ guardianId: 3, readAt: null, reminded: true }] },
    }),
  });

  const { data } = await getSchoolNewsReaders({ schoolId: 1, newsId: 2 });

  expect(toSchoolNewsReaders(data).readers).toMatchObject([
    { guardianId: '3', readAt: null, reminded: true },
  ]);
});
