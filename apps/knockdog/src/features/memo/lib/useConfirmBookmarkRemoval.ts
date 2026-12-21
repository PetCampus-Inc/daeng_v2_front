import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { BookmarkRemoveConfirmation } from '@entities/bookmark';
import { createMemoQueryOptions } from '@entities/memo';

import { useDeleteMemoMutation } from '../api/useMemoMutation';
import { openConfirmAction } from './openConfirmAction';

/**
 * 저장 해제 확인 모달(C-05)을 띄우는 함수를 돌려준다.
 * 확인하면 isConfirmed가 true이고, onRemoved는 저장 해제가 성공한 뒤 부르면 남긴 메모를 함께 삭제한다.
 */
const useConfirmBookmarkRemoval = () => {
  const queryClient = useQueryClient();
  const { mutateAsync: removeMemo } = useDeleteMemoMutation();
  const isConfirmingRef = useRef(false);

  /** 이 유치원에 남긴 메모가 있는지 확인한다. 확인하지 못하면 없는 것으로 본다 */
  const findHasMemo = useCallback(
    async (kindergartenId: string) => {
      const memo = await queryClient.fetchQuery(createMemoQueryOptions(kindergartenId)).catch(() => null);
      return Boolean(memo && (memo.content.trim().length > 0 || memo.photos.length > 0));
    },
    [queryClient]
  );

  const confirmRemoval = useCallback(
    async (kindergartenId: string): Promise<BookmarkRemoveConfirmation> => {
      // 확인 창이 떠 있는 동안 다시 눌러도 창이 또 뜨지 않게 한다
      if (isConfirmingRef.current) return { isConfirmed: false };
      isConfirmingRef.current = true;

      const hasMemo = await findHasMemo(kindergartenId);
      const isConfirmed = await openConfirmAction({
        title: '저장 목록에서 삭제할까요?',
        description: hasMemo
          ? '이 유치원에 남긴 메모도 함께 삭제돼요.\n다시 저장해도 메모는 복구되지 않아요.'
          : '이 유치원이 저장 목록에서 삭제돼요.',
        cancelLabel: '그대로 두기',
        confirmLabel: '삭제하기',
      }).finally(() => {
        isConfirmingRef.current = false;
      });

      return {
        isConfirmed,
        onRemoved: () => {
          if (hasMemo) removeMemo({ targetId: kindergartenId }).catch(() => undefined);
        },
      };
    },
    [findHasMemo, removeMemo]
  );

  return { confirmRemoval };
};

export { useConfirmBookmarkRemoval };
