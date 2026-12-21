'use client';

import { Icon } from '@knockdog/ui';
import { pushGuardianDailyNoticeList } from '../lib/pushGuardianDailyNoticeList';
import { useStackNavigation } from '@shared/lib/bridge';

export const GuardianNoticeHistoryButton = () => {
  const { push } = useStackNavigation();
  const handleHistoryClick = () => pushGuardianDailyNoticeList(push);
  return (
    <button
      type='button'
      className='bg-bg-100 radius-r5 flex w-full items-center justify-between px-4 py-5 text-left'
      onClick={handleHistoryClick}
    >
      <span className='flex flex-col gap-1'>
        <span className='body1-bold text-text-primary'>지난 알림장 찾아보기</span>
        <span className='caption1-regular text-text-tertiary'>이전에 다녔던 유치원의 알림장을 찾아볼 수 있어요.</span>
      </span>
      <Icon icon='ChevronRight' className='text-fill-secondary-500 size-6' />
    </button>
  );
};
