// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { getInquiryDetail } from './inquiry';
import { inquiryDetailQueryKey, useInquiryDetailQuery } from './useInquiryDetailQuery';

vi.mock('./inquiry', () => ({ getInquiryDetail: vi.fn() }));

it('방금 본 문의를 다시 열어도 그 사이 달린 답변을 불러온다', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  queryClient.setQueryData(inquiryDetailQueryKey('user', 7), { id: 7, status: 'WAITING' });
  vi.mocked(getInquiryDetail).mockResolvedValue({ data: { id: 7, status: 'ANSWERED' } } as never);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  const { result } = renderHook(() => useInquiryDetailQuery({ userId: 'user', inquiryId: 7 }), { wrapper });

  await waitFor(() => expect(result.current.data?.status).toBe('ANSWERED'));
});
