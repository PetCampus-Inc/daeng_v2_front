import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteComparisonHistories, comparisonsQueryKeys, type ComparisonHistoryItem } from '@entities/compare';
import type { ApiResponse } from '@shared/api';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';

function useDeleteComparisonHistoryMutation() {
  const queryClient = useQueryClient();
  const queryKey = comparisonsQueryKeys.history();

  return useMutation({
    mutationFn: deleteComparisonHistories,
    onSuccess: async (_, ids) => {
      const deletedIds = new Set(ids);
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
