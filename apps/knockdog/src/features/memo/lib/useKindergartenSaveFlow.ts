import { useCallback } from 'react';

import { toast } from '@shared/ui/toast';

import { useConfirmBookmarkRemoval } from './useConfirmBookmarkRemoval';
import { useMemoSheet } from './useMemoSheet';

/** 저장 snackbar에서 '메모 추가'를 누를 시간을 주기 위해 기본(2초)보다 길게 보여준다 */
const SAVED_SNACKBAR_DURATION_MS = 4000;

interface SaveToggleVariables {
  id: string;
  /** 지금 저장돼 있는지. true면 저장 해제를, false면 저장을 요청한다 */
  bookmarked: boolean;
}

interface UseKindergartenSaveFlowParams {
  /** 화면이 쓰는 기존 저장·저장 해제 요청 (useDetailBookmarkToggle의 mutate) */
  toggleBookmark: (variables: SaveToggleVariables, options?: { onSuccess?: () => void }) => void;
  /** 저장이 성공했을 때 화면별로 더 할 일 (예: 상세 페이지의 첫 저장 안내) */
  onSaved?: () => void;
  /** 저장했을 때 '메모 추가' snackbar(C-04)를 띄울지. 기본은 띄운다 */
  shouldShowSavedSnackbar?: boolean;
}

/**
 * 유치원 저장 버튼을 눌렀을 때의 흐름 (C-04, C-05)
 * - 저장 전: 저장하고 snackbar를 띄운다. snackbar의 '메모 추가'는 메모 입력 시트를 연다.
 * - 저장 후: 삭제 확인 모달을 띄우고, 확인하면 저장을 해제한다. 메모가 있으면 함께 삭제한다.
 */
const useKindergartenSaveFlow = ({
  toggleBookmark,
  onSaved,
  shouldShowSavedSnackbar = true,
}: UseKindergartenSaveFlowParams) => {
  const { openMemoSheet } = useMemoSheet();
  const { confirmRemoval } = useConfirmBookmarkRemoval();

  const showSavedSnackbar = useCallback(
    (kindergartenId: string) => {
      toast({
        title: '저장한 유치원에 메모를 할 수 있어요',
        type: 'success',
        duration: SAVED_SNACKBAR_DURATION_MS,
        className: 'mx-4 w-[calc(100%-2rem)]',
        action: {
          label: '메모 추가',
          className: 'text-text-accent',
          onSelect: () => {
            openMemoSheet(kindergartenId);
          },
        },
      });
    },
    [openMemoSheet]
  );

  const handleSaveClick = useCallback(
    async (kindergartenId: string, isSaved: boolean) => {
      if (!isSaved) {
        toggleBookmark(
          { id: kindergartenId, bookmarked: false },
          {
            onSuccess: () => {
              onSaved?.();
              if (shouldShowSavedSnackbar) showSavedSnackbar(kindergartenId);
            },
          }
        );
        return;
      }

      const { isConfirmed, onRemoved } = await confirmRemoval(kindergartenId);
      if (!isConfirmed) return;

      toggleBookmark({ id: kindergartenId, bookmarked: true }, { onSuccess: onRemoved });
    },
    [confirmRemoval, onSaved, shouldShowSavedSnackbar, showSavedSnackbar, toggleBookmark]
  );

  return { handleSaveClick };
};

export { useKindergartenSaveFlow };
export type { SaveToggleVariables, UseKindergartenSaveFlowParams };
