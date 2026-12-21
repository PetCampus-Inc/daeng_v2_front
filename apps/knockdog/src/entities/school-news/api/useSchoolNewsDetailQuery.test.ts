import { QueryClient, useQuery } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';

import { api } from '@shared/api';

import { schoolNewsDetailQueryKey, useSchoolNewsDetailQuery } from './useSchoolNewsDetailQuery';

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: vi.fn(),
}));
vi.mock('@shared/api', () => ({
  api: { get: vi.fn(() => ({ json: vi.fn().mockResolvedValue({ data: null }) })) },
}));

it('같은 소식도 조회 모드별로 캐시를 구분하고 상세 요청에 모드를 전달한다', async () => {
  const schoolId = 12;
  const newsId = 34;
  const detailKey = schoolNewsDetailQueryKey(schoolId, newsId);

  useSchoolNewsDetailQuery({ schoolId, newsId, viewer: 'OWNER' });
  useSchoolNewsDetailQuery({ schoolId, newsId, viewer: 'GUARDIAN' });

  const [ownerOptions, guardianOptions] = vi.mocked(useQuery).mock.calls.map(([options]) => options);
  if (!ownerOptions || !guardianOptions) throw new Error('두 조회 모드의 쿼리 옵션이 필요합니다.');

  expect(ownerOptions.queryKey).toEqual([...detailKey, 'OWNER']);
  expect(guardianOptions.queryKey).toEqual([...detailKey, 'GUARDIAN']);

  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  await queryClient.fetchQuery(ownerOptions);
  await queryClient.fetchQuery(guardianOptions);

  expect(api.get).toHaveBeenNthCalledWith(1, 'schools/12/news/34', {
    searchParams: { viewer: 'OWNER' },
  });
  expect(api.get).toHaveBeenNthCalledWith(2, 'schools/12/news/34', {
    searchParams: { viewer: 'GUARDIAN' },
  });
});
