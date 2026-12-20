// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const mutation = vi.hoisted(() => ({
  current: { mutate: () => {}, isPending: false, variables: undefined as { type: string } | undefined },
}));

vi.mock('@entities/user', async () => {
  const { OPTIONAL_CONSENT_CONFIG } = await vi.importActual<
    typeof import('@entities/user/model/optionalConsentConfig')
  >('@entities/user/model/optionalConsentConfig');
  const { visibleItems } = await vi.importActual<typeof import('@entities/user/lib/optionalConsentItems')>(
    '@entities/user/lib/optionalConsentItems'
  );
  const data = {
    items: [
      { type: 'ANALYTICS_CONSENT', title: '분석', legalDocumentId: 1, agreed: false, needsResponse: false },
    ],
  };
  return {
    OPTIONAL_CONSENT_CONFIG,
    visibleItems,
    useOptionalConsentsQuery: () => ({ isSuccess: true, data, refetch: () => {} }),
    usePutOptionalConsentMutation: () => mutation.current,
    useUserStore: (select: (state: unknown) => unknown) => select({ user: { userId: 'u1' } }),
  };
});
vi.mock('@shared/lib/bridge', () => ({ useBridge: () => ({ request: () => Promise.resolve() }) }));
const toastMock = vi.hoisted(() => vi.fn());
vi.mock('@shared/ui/toast', () => ({ toast: toastMock }));

import { useOptionalConsentToggles } from './useOptionalConsentToggles';
import { useRecordingSupportStore } from './useRecordingSupportStore';

describe('선택 동의 토글', () => {
  afterEach(cleanup);

  test('선택 동의가 저장되면 하단에 체크 아이콘이 있는 성공 토스트를 표시한다', () => {
    useRecordingSupportStore.setState({ supported: true });
    const mutate = vi.fn();
    mutation.current = { mutate, isPending: false, variables: undefined };
    const { result } = renderHook(() => useOptionalConsentToggles());

    result.current[0]?.onChange(true);
    expect(toastMock).not.toHaveBeenCalled();
    mutate.mock.calls[0]?.[1].onSuccess();
    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ type: 'success', position: 'bottom' }));
  });

  test('다른 항목의 저장이 진행 중이어도 토글을 잠근다(같은 항목의 요청이 겹치지 않게)', () => {
    useRecordingSupportStore.setState({ supported: true });
    mutation.current = { mutate: () => {}, isPending: true, variables: { type: 'OTHER' } };

    const { result } = renderHook(() => useOptionalConsentToggles());

    expect(result.current.map((toggle) => toggle.disabled)).toEqual([true]);
  });
});
