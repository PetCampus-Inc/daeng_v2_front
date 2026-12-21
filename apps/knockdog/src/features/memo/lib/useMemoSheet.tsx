import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { overlay } from 'overlay-kit';

import { createMemoQueryOptions, isLegacyMemo } from '@entities/memo';
import { COMMON_ERROR_TOAST_MESSAGE, toast } from '@shared/ui/toast';

import { useDeleteMemoMutation, useMemoMutation } from '../api/useMemoMutation';
import { MemoEditSheet } from '../ui/MemoEditSheet';

/**
 * 저장한 유치원의 메모 입력·수정 시트를 여는 함수를 돌려준다.
 * 저장은 기존 메모 API를 그대로 쓰고(사진 없이 본문만), 삭제는 기존 메모 삭제 API를 쓴다.
 */
const useMemoSheet = () => {
  const queryClient = useQueryClient();
  const { mutateAsync: saveMemo } = useMemoMutation();
  const { mutateAsync: removeMemo } = useDeleteMemoMutation();

  const openMemoSheet = useCallback(
    async (kindergartenId: string) => {
      // 이미 메모가 있으면 채워서 연다. 확인하지 못하면 빈 입력창으로 연다.
      const memo = await queryClient.fetchQuery(createMemoQueryOptions(kindergartenId)).catch(() => null);
      // 레거시 메모는 새 메모 시트로 고칠 수 없다 (메모 영역의 배너로 안내한다)
      if (memo && isLegacyMemo(memo)) return;

      const handleSave = async (content: string) => {
        try {
          await saveMemo({ targetId: kindergartenId, content, photoKeys: [] });
          return true;
        } catch {
          toast(COMMON_ERROR_TOAST_MESSAGE);
          return false;
        }
      };

      const handleDelete = async () => {
        try {
          await removeMemo({ targetId: kindergartenId });
          toast({
            title: '이 유치원의 메모가 삭제됐어요.',
            type: 'success',
            className: 'mx-4 w-[calc(100%-2rem)]',
          });
          return true;
        } catch {
          toast(COMMON_ERROR_TOAST_MESSAGE);
          return false;
        }
      };

      const initialContent = memo?.content.trim() ?? '';

      overlay.open(({ isOpen, close }) => (
        <MemoEditSheet
          isOpen={isOpen}
          close={close}
          initialContent={initialContent}
          onSave={handleSave}
          onDelete={initialContent ? handleDelete : undefined}
        />
      ));
    },
    [queryClient, saveMemo, removeMemo]
  );

  return { openMemoSheet };
};

export { useMemoSheet };
