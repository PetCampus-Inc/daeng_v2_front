'use client';

import { useCallback } from 'react';
import { METHODS } from '@knockdog/bridge-core';

import {
  OPTIONAL_CONSENT_CONFIG,
  useOptionalConsentsQuery,
  usePutOptionalConsentMutation,
  useUserStore,
  visibleItems,
} from '@entities/user';
import { useBridge } from '@shared/lib/bridge';
import { toast } from '@shared/ui/toast';

import { useRecordingSupportStore } from './useRecordingSupportStore';

const SAVE_FAILED_MESSAGE = '동의 설정에 실패했어요. 잠시 후 다시 시도해 주세요.';

interface OptionalConsentToggle {
  type: string;
  label: string;
  detailPath: string;
  checked: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}

/** 이용약관 화면의 선택 동의 행. 응답 여부(`needsResponse`)와 상관없이 보여 줄 수 있는 항목은 모두 나온다. */
function useOptionalConsentToggles(): OptionalConsentToggle[] {
  const bridge = useBridge();
  const userId = useUserStore((state) => state.user?.userId);
  const supported = useRecordingSupportStore((state) => state.supported);
  const query = useOptionalConsentsQuery(userId);
  const { mutate, isPending, variables } = usePutOptionalConsentMutation(userId);
  const { refetch } = query;

  const handleChange = useCallback(
    (type: string, legalDocumentId: number, next: boolean) => {
      // 철회는 서버 응답을 기다리지 않고 앱의 녹화부터 끈다.
      if (!next && OPTIONAL_CONSENT_CONFIG[type]?.requiresRecordingSupport) {
        bridge
          .request(METHODS.analyticsSetRecordingConsent, { enabled: false, observedAt: Date.now() })
          .catch((error) => console.warn('[analytics] native setRecordingConsent failed', error));
      }

      mutate(
        { type, legalDocumentId, agreed: next },
        {
          onSuccess: () => {
            const enableToast = OPTIONAL_CONSENT_CONFIG[type]?.enableToast;
            if (next && enableToast) toast({ title: enableToast, type: 'success', shape: 'rounded', position: 'bottom' });
          },
          onError: () => {
            toast({ title: SAVE_FAILED_MESSAGE, shape: 'rounded', position: 'bottom' });
            void refetch();
          },
        }
      );
    },
    [bridge, mutate, refetch]
  );

  if (!userId || !query.isSuccess) return [];

  return visibleItems(query.data.items, supported).map((item) => {
    const config = OPTIONAL_CONSENT_CONFIG[item.type];
    const isThisPending = isPending && variables?.type === item.type;

    return {
      type: item.type,
      label: config?.settingsLabel ?? item.title,
      detailPath: config?.detailPath ?? '',
      // 요청이 진행 중이면 요청한 값, 실패하면 서버 값으로 돌아간다(캐시를 미리 고치지 않는다).
      checked: isThisPending ? variables.agreed : item.agreed,
      // 진행 상태는 마지막 요청만 알 수 있어, 하나라도 저장 중이면 모두 잠가 같은 항목의 요청이 겹치지 않게 한다.
      disabled: isPending,
      onChange: (next: boolean) => handleChange(item.type, item.legalDocumentId, next),
    };
  });
}

export { useOptionalConsentToggles, type OptionalConsentToggle };
