import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteComparisonHistory, comparisonsQueryKeys, type ComparisonHistoryItem } from '@entities/compare';
import type { ApiResponse } from '@shared/api';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';

function useDeleteComparisonHistoryMutation() {
  const queryClient = useQueryClient();
  const queryKey = comparisonsQueryKeys.history();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      const results = await Promise.allSettled(ids.map((id) => deleteComparisonHistory(id)));
      return new Set(ids.filter((_, index) => results[index]?.status === 'fulfilled'));
    },
    onSuccess: async (deletedIds) => {
      if (deletedIds.size === 0) return;
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<ApiResponse<ComparisonHistoryItem[]>>(
        queryKey,
        (current) => current && { ...current, data: current.data.filter(({ id }) => !deletedIds.has(id)) }
      );
      void queryClient.invalidateQueries({ queryKey });
      syncWebViewQuery.invalidate(queryKey);
    },
  });
}

export { useDeleteComparisonHistoryMutation };
