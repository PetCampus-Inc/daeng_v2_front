'use client';

import { useEffect, useState } from 'react';
import { IconButton } from '@knockdog/ui';
import { useBookmarkPostMutation, useBookmarkDeleteMutation } from '../api/useBookmarkMutation';
import { trackSchoolBookmarkChanged, type BookmarkEntryPoint } from '@shared/lib/analytics';

/** 저장 해제 직전 확인 결과. 확인하지 않았으면 isConfirmed가 false이고, 해제가 성공하면 onRemoved를 부른다 */
interface BookmarkRemoveConfirmation {
  isConfirmed: boolean;
  onRemoved?: () => void;
}

interface BookmarkToggleIconProps {
  id: string;
  bookmarked: boolean;
  disabled?: boolean;
  className?: string;
  entryPoint?: BookmarkEntryPoint;
  /** 저장 해제를 하기 전에 거칠 확인 단계. 없으면 바로 해제한다 */
  confirmRemove?: (id: string) => Promise<BookmarkRemoveConfirmation>;
}

const BookmarkToggleIcon = ({
  id,
  bookmarked,
  disabled = false,
  className = '',
  entryPoint = 'other',
  confirmRemove,
}: BookmarkToggleIconProps) => {
  const [isBookmarked, setIsBookmarked] = useState(bookmarked);
  const { mutate: postBookmark, isPending: isPosting } = useBookmarkPostMutation();
  const { mutate: deleteBookmark, isPending: isDeleting } = useBookmarkDeleteMutation();

  useEffect(() => {
    setIsBookmarked(bookmarked);
  }, [bookmarked]);

  const isMutating = isPosting || isDeleting;

  /** 저장을 해제한다. confirmRemove가 있으면 확인을 받은 뒤에만 해제한다 */
  const removeBookmark = async () => {
    const confirmation = confirmRemove ? await confirmRemove(id) : { isConfirmed: true, onRemoved: undefined };
    if (!confirmation.isConfirmed) return;

    deleteBookmark(id, {
      onSuccess: () => {
        setIsBookmarked(false);
        trackSchoolBookmarkChanged({ listing_id: id, is_bookmarked: 0, entry_point: entryPoint });
        confirmation.onRemoved?.();
      },
    });
  };

  return (
    <IconButton
      icon={isBookmarked ? 'BookmarkFill' : 'BookmarkLine'}
      className={className}
      disabled={isMutating || disabled}
      onClick={(event) => {
        event.stopPropagation();

        if (isBookmarked) {
          removeBookmark();
        } else {
          postBookmark(id, {
            onSuccess: () => {
              setIsBookmarked(true);
              trackSchoolBookmarkChanged({ listing_id: id, is_bookmarked: 1, entry_point: entryPoint });
            },
          });
        }
      }}
    />
  );
};

export { BookmarkToggleIcon };
export type { BookmarkRemoveConfirmation };
