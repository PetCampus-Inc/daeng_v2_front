'use client';

import { ActionButton } from '@knockdog/ui';

import { ownerTourContent } from '../config/ownerTourContent';
import { OwnerTourSheet } from './OwnerTourSheet';

import { OwnerKindergartenCard, OwnerProfileRow } from '@features/role-conversion';

interface OwnerTourAbortSheetProps {
  isOpen: boolean;
  close: () => void;
  onCreateProfile: () => void;
}

/** 체험을 중간에 끝낸 뒤 원장 프로필 등록을 권하는 시트 */
function OwnerTourAbortSheet({ isOpen, close, onCreateProfile }: OwnerTourAbortSheetProps) {
  const { abortSheet } = ownerTourContent;

  return (
    <OwnerTourSheet
      isOpen={isOpen}
      close={close}
      label={abortSheet.title}
      footer={
        <>
          <ActionButton
            type='button'
            variant='primaryFill'
            size='large'
            className='w-full font-bold'
            onClick={onCreateProfile}
          >
            {abortSheet.createProfile}
          </ActionButton>
          <button type='button' className='body2-regular text-text-tertiary h-12 w-full' onClick={close}>
            {abortSheet.close}
          </button>
        </>
      }
    >
      <div className='shrink-0 px-5 pt-5'>
        <div className='overflow-hidden rounded-[20px] border border-[#ececf1] shadow-[0_10px_28px_-10px_#14171f38]'>
          <OwnerProfileRow name={abortSheet.ownerName} profileImageUrl='/images/owner-tour/profile-avatar.jpg' />
          <OwnerKindergartenCard
            name={abortSheet.kindergartenName}
            address={abortSheet.address}
            imageUrl='/images/owner-tour/kindergarten.jpg'
          />
        </div>
      </div>
      <div className='flex shrink-0 flex-col items-center gap-1 px-4 pt-6 pb-2 text-center'>
        <h2 className='h3-extrabold text-text-primary'>{abortSheet.title}</h2>
        <p className='body2-regular text-text-secondary'>{abortSheet.description}</p>
      </div>
    </OwnerTourSheet>
  );
}

export { OwnerTourAbortSheet };
