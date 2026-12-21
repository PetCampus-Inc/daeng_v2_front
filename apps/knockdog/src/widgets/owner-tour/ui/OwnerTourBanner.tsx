'use client';

import { overlay } from 'overlay-kit';

import { Icon } from '@knockdog/ui';

import { ownerTourContent } from '../config/ownerTourContent';
import { OwnerTourGuideSheet } from './OwnerTourGuideSheet';

/** 보호자 마이 탭의 둘러보기 진입 배너 (체험을 끝낸 적이 없는 계정) */
function OwnerTourBanner({ userId }: { userId: string }) {
  const handleClick = () => {
    overlay.open(({ isOpen, close }) => <OwnerTourGuideSheet isOpen={isOpen} close={close} userId={userId} />);
  };

  return (
    <button
      type='button'
      className='flex w-full items-center justify-between gap-2 rounded-xl bg-[#FFF7EC] p-4 text-left'
      onClick={handleClick}
    >
      <span className='flex flex-col gap-1'>
        <span className='body1-bold text-text-accent flex items-center gap-1'>
          <Icon icon='KindergartenFill' className='size-5' />
          {ownerTourContent.banner.title}
        </span>
        <span className='body2-regular text-text-primary'>{ownerTourContent.banner.description}</span>
      </span>
      <Icon icon='ChevronRight' className='text-text-accent size-6 shrink-0' />
    </button>
  );
}

export { OwnerTourBanner };
