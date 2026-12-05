import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';

import { bookmarkQueries, deleteBookmark, postBookmark } from '@entities/bookmark';
import { trackSchoolBookmarkChanged } from '@shared/lib/analytics';
import { toast } from '@shared/ui/toast';

const LIST_BOOKMARK_MUTATION_KEY = [...bookmarkQueries.keys.all(), 'nearby-list'];

interface ToggleBookmarkParams {
  id: string;
  bookmarked: boolean;
}

const useListBookmarkToggle = () => {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: LIST_BOOKMARK_MUTATION_KEY,
    mutationFn: ({ id, bookmarked }: ToggleBookmarkParams) => bookmarked ? deleteBookmark(id) : postBookmark(id),
    onSuccess: async (_response, { id, bookmarked }) => {
      trackSchoolBookmarkChanged({
        listing_id: id,
        is_bookmarked: bookmarked ? 0 : 1,
        entry_point: 'search',
      });
      await queryClient.invalidateQueries({ queryKey: bookmarkQueries.keys.all() });

      if (!bookmarked) {
        toast({
          title: '저장 목록에 추가했어요',
          type: 'success',
          className: 'mx-4 w-[calc(100%-2rem)]',
        });
      }
    },
  });

  const toggleBookmark = (params: ToggleBookmarkParams) => {
    if (queryClient.isMutating({ mutationKey: LIST_BOOKMARK_MUTATION_KEY, predicate: (mutation) => {
      const pending = mutation.state.variables as ToggleBookmarkParams | undefined;
      return pending?.id === params.id;
    } })) return;

    mutate(params);
  };

  return { toggleBookmark };
};

const useIsListBookmarkPending = (id: string) =>
  useIsMutating({
    mutationKey: LIST_BOOKMARK_MUTATION_KEY,
    predicate: (mutation) => (mutation.state.variables as ToggleBookmarkParams | undefined)?.id === id,
  }) > 0;

export { useIsListBookmarkPending, useListBookmarkToggle };
