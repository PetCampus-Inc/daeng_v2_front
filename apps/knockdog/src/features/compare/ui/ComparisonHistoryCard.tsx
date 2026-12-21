'use client';

import { Avatar, AvatarFallback, AvatarImage, Checkbox, Icon } from '@knockdog/ui';
import { s3ToUrl, type KindergartenShortInfo } from '@entities/compare';
import { useStackNavigation } from '@shared/lib/bridge';

interface ComparisonHistoryCardProps {
  kindergartens: [KindergartenShortInfo, KindergartenShortInfo];
  date: string;
  selection?: {
    checked: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
  };
}

function ComparisonHistoryCard({ kindergartens: [left, right], date, selection }: ComparisonHistoryCardProps) {
  const { push } = useStackNavigation();
  const title = `${left.name} · ${right.name}`;
  const content = (
    <>
      <div aria-hidden className='relative h-14 w-15 shrink-0'>
        <Avatar className='bg-fill-secondary-300 absolute top-1/2 right-0 size-[46px] -translate-y-1/2 rounded-[10px]'>
          <AvatarImage className='object-cover' src={s3ToUrl(right.thumbnailS3Key)} alt='' />
        </Avatar>
        <Avatar className='border-line-200 absolute top-0 left-0 size-14 rounded-[10px] border'>
          <AvatarImage className='object-cover' src={s3ToUrl(left.thumbnailS3Key)} alt='' />
          <AvatarFallback className='bg-primitive-neutral-100'>
            <Icon icon='Kindergarten' className='text-fill-secondary-400 size-7' />
          </AvatarFallback>
        </Avatar>
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <span className='body1-medium text-text-primary truncate'>{title}</span>
        <span className='body2-medium text-text-tertiary'>{date}</span>
      </div>
    </>
  );

  if (selection) {
    return (
      <Checkbox
        size='sm'
        checked={selection.checked}
        disabled={selection.disabled}
        onCheckedChange={selection.onChange}
        className='w-full cursor-pointer gap-3 py-4 text-left [&_[data-slot=checkbox-indicator]]:rounded-full [&_[data-slot=checkbox-indicator][data-checked]]:border-fill-primary-500 [&_[data-slot=checkbox-indicator][data-checked]]:bg-fill-primary-500'
      >
        {content}
      </Checkbox>
    );
  }

  return (
    <button
      type='button'
      className='flex w-full items-center gap-3 py-4 text-left'
      onClick={() => void push({ pathname: '/compare-complete', query: { ids: [String(left.id), String(right.id)] } })}
    >
      {content}
      <Icon icon='ChevronRight' className='text-text-tertiary size-6 shrink-0' />
    </button>
  );
}

export { ComparisonHistoryCard };
