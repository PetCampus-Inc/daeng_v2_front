import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';

import { bookmarkQueries, deleteBookmark, postBookmark, type BookmarkItem } from '@entities/bookmark';
import { trackSchoolBookmarkChanged } from '@shared/lib/analytics';
import { toast } from '@shared/ui/toast';

const LIST_BOOKMARK_MUTATION_KEY = [...bookmarkQueries.keys.all(), 'nearby-list'];

interface ToggleBookmarkParams {
  id: string;
  bookmarked: boolean;
  removed?: { item: BookmarkItem; index: number };
  onRestored?: () => void;
  /** 저장·저장 해제가 성공했을 때 더 할 일 (예: 저장 해제 시 메모 함께 삭제) */
  onSuccess?: () => void;
}

const useListBookmarkToggle = (savedMode = false) => {
  const queryClient = useQueryClient();
  const bookmarkKey = bookmarkQueries.keys.all();

  const { mutate } = useMutation<unknown, Error, ToggleBookmarkParams>({
    mutationKey: LIST_BOOKMARK_MUTATION_KEY,
    mutationFn: ({ id, bookmarked }: ToggleBookmarkParams) => bookmarked ? deleteBookmark(id) : postBookmark(id),
    onSuccess: async (_response, { id, bookmarked, removed, onRestored, onSuccess }) => {
      trackSchoolBookmarkChanged({
        listing_id: id,
        is_bookmarked: bookmarked ? 0 : 1,
        entry_point: savedMode ? 'bookmark_list' : 'search',
      });
      onSuccess?.();

      if (savedMode && removed) {
        await queryClient.cancelQueries({ queryKey: bookmarkKey });
        queryClient.setQueryData<BookmarkItem[]>(bookmarkKey, (items = []) => {
          const nextItems = items.filter((item) => String(item.id) !== id);
          if (!bookmarked) nextItems.splice(removed.index, 0, removed.item);
          return nextItems;
        });
        void queryClient.invalidateQueries({ queryKey: bookmarkKey, refetchType: 'none' });
        if (!bookmarked) onRestored?.();
        toast({
          title: bookmarked ? '저장 목록에서 삭제했어요' : '저장 해제를 취소했어요',
          type: 'success',
          className: 'mx-4 w-[calc(100%-2rem)]',
          // 실행취소가 있는 삭제 토스트는 웹에만 그려지므로, 이어지는 취소 토스트도 같은 웹 위치를 쓴다
          isWebOnly: true,
          action: bookmarked ? {
            label: '실행취소',
            onSelect: () => mutate({ id, bookmarked: false, removed, onRestored }),
          } : undefined,
        });
        return;
      }

      await queryClient.invalidateQueries({ queryKey: bookmarkKey });

      if (!bookmarked) {
        toast({
          title: '저장 목록에 추가했어요',
          type: 'success',
          className: 'mx-4 w-[calc(100%-2rem)]',
        });
      }
    },
  });

  /** options.onSuccess는 params.onSuccess와 같은 뜻이며, useKindergartenSaveFlow의 toggleBookmark 모양에 맞추기 위해 둔다 */
  const toggleBookmark = (params: ToggleBookmarkParams, options?: { onSuccess?: () => void }) => {
    if (queryClient.isMutating({ mutationKey: LIST_BOOKMARK_MUTATION_KEY, predicate: (mutation) => {
      const pending = mutation.state.variables as ToggleBookmarkParams | undefined;
      return pending?.id === params.id;
    } })) return;

    const items = savedMode ? queryClient.getQueryData<BookmarkItem[]>(bookmarkKey) : undefined;
    const index = items?.findIndex((item) => String(item.id) === params.id) ?? -1;
    const item = items?.[index];
    mutate({ ...params, onSuccess: options?.onSuccess ?? params.onSuccess, removed: item ? { item, index } : undefined });
  };

  return { toggleBookmark };
};

const useIsListBookmarkPending = (id: string) =>
  useIsMutating({
    mutationKey: LIST_BOOKMARK_MUTATION_KEY,
    predicate: (mutation) => (mutation.state.variables as ToggleBookmarkParams | undefined)?.id === id,
  }) > 0;

export { useIsListBookmarkPending, useListBookmarkToggle };
