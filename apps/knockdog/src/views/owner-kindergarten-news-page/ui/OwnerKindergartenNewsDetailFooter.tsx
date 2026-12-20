'use client';

import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import {
  NEWS_READ_STATUS,
  getNewsReadStatus,
} from '@views/owner-kindergarten-news-page/lib/getNewsReadStatus';

interface OwnerKindergartenNewsDetailFooterProps {
  readCount: number;
  guardianTotalCount: number;
  onOpenReadReaction?: () => void;
}

function OwnerKindergartenNewsDetailFooter({
  readCount,
  guardianTotalCount,
  onOpenReadReaction,
}: OwnerKindergartenNewsDetailFooterProps) {
  const { detail } = ownerKindergartenNewsContent;
  const readStatus = getNewsReadStatus({ readCount, guardianTotalCount });

  // 연결된 보호자가 없으면 읽음 요약 바를 보여 주지 않는다.
  if (readStatus === NEWS_READ_STATUS.noGuardian) return null;

  const isNoneRead = readStatus === NEWS_READ_STATUS.noneRead;

  return (
    <div
      data-demo-allowed
      className='bg-bg-0 flex w-full items-center gap-1 rounded-t-xl px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] [clip-path:inset(-12px_0_0)]'
    >
      <button
        type='button'
        className='flex min-w-0 flex-1 items-center gap-1 text-left'
        onClick={onOpenReadReaction}
      >
        <Icon
          icon='CheckFill'
          className={cn('size-6 shrink-0', isNoneRead ? 'text-primitive-neutral-500' : 'text-text-accent')}
          aria-hidden
        />
        <p className='label-semibold text-text-secondary break-keep'>
          {isNoneRead ? (
            detail.readStatusNoneRead
          ) : (
            <>
              {detail.readStatusPrefix} {guardianTotalCount}
              {detail.readStatusMiddle}{' '}
              <span className='text-text-accent'>{readCount}</span>
              {detail.readStatusSuffix}
            </>
          )}
        </p>
      </button>
      <button
        type='button'
        className='body2-semibold text-text-accent shrink-0 underline underline-offset-2'
        onClick={onOpenReadReaction}
      >
        {detail.sendNotificationLabel}
      </button>
    </div>
  );
}

export { OwnerKindergartenNewsDetailFooter };
