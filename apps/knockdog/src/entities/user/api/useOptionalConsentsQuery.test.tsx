// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const getOptionalConsents = vi.hoisted(() => vi.fn());
const putOptionalConsent = vi.hoisted(() => vi.fn());
vi.mock('./optionalConsents', () => ({ getOptionalConsents, putOptionalConsent }));

import { useOptionalConsentsQuery, usePutOptionalConsentMutation } from './useOptionalConsentsQuery';

const item = (agreed: boolean) => ({
  type: 'ANALYTICS_CONSENT',
  title: '분석 동의',
  legalDocumentId: 1,
  agreed,
  needsResponse: !agreed,
  changedAt: null,
});

describe('선택 동의 저장', () => {
  afterEach(cleanup);

  test('저장 전에 시작된 조회가 늦게 끝나도 저장한 값을 되돌리지 않는다', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    getOptionalConsents.mockResolvedValueOnce({ items: [item(false)], observedAt: 1 });
    const { result } = renderHook(
      () => ({ query: useOptionalConsentsQuery('u1'), put: usePutOptionalConsentMutation('u1') }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));

    let finishStaleGet: (value: unknown) => void = () => {};
    getOptionalConsents.mockReturnValueOnce(new Promise((resolve) => (finishStaleGet = resolve)));
    act(() => {
      void result.current.query.refetch();
    });
    putOptionalConsent.mockResolvedValueOnce({ item: item(true), observedAt: 3 });
    await act(() =>
      result.current.put.mutateAsync({ type: 'ANALYTICS_CONSENT', legalDocumentId: 1, agreed: true })
    );
    await act(async () => finishStaleGet({ items: [item(false)], observedAt: 2 }));

    expect(client.getQueryData(['optionalConsents', 'u1'])).toEqual({ items: [item(true)], observedAt: 3 });
  });
});
