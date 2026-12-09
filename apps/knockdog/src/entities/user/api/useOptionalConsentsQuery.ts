import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getOptionalConsents, putOptionalConsent, type OptionalConsents } from './optionalConsents';

const OPTIONAL_CONSENTS_QUERY_KEY = 'optionalConsents';

/** 계정 전환 시 이전 사용자의 응답이 재사용되지 않도록 분리한다. */
const optionalConsentsQueryKey = (userId?: string) => [OPTIONAL_CONSENTS_QUERY_KEY, userId] as const;

function useOptionalConsentsQuery(userId?: string) {
  return useQuery({
    queryKey: optionalConsentsQueryKey(userId),
    queryFn: getOptionalConsents,
    enabled: Boolean(userId),
    staleTime: 0,
  });
}

/** 성공하면 같은 키의 목록에서 해당 종류만 바꾸고, `observedAt`을 응답 시각으로 올린다. */
function usePutOptionalConsentMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: putOptionalConsent,
    onSuccess: ({ item, observedAt }) => {
      queryClient.setQueryData<OptionalConsents>(optionalConsentsQueryKey(userId), (previous) =>
        previous
          ? {
              items: previous.items.map((current) => (current.type === item.type ? item : current)),
              observedAt,
            }
          : previous
      );
    },
  });
}

export {
  OPTIONAL_CONSENTS_QUERY_KEY,
  optionalConsentsQueryKey,
  useOptionalConsentsQuery,
  usePutOptionalConsentMutation,
};
