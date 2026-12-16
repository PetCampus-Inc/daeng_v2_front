'use client';

import { ActionButton } from '@knockdog/ui';

import { ownerTourContent } from '../config/ownerTourContent';
import { OwnerTourFeatureCards } from './OwnerTourFeatureCards';
import { OwnerTourSheet } from './OwnerTourSheet';

interface OwnerTourEndSheetProps {
  isOpen: boolean;
  /** X·밀어서 닫기·'체험 종료' */
  onEnd: () => void;
  onCreateProfile: () => void;
}

/** 4가지 기능을 모두 써 본 뒤의 체험 종료 시트 */
function OwnerTourEndSheet({ isOpen, onEnd, onCreateProfile }: OwnerTourEndSheetProps) {
  const { endSheet } = ownerTourContent;

  return (
    <OwnerTourSheet
      isOpen={isOpen}
      close={onEnd}
      label={endSheet.title}
      className='h-[708px]'
      footer={
        <>
          <ActionButton
            type='button'
            variant='primaryFill'
            size='large'
            className='w-full font-bold'
            onClick={onCreateProfile}
          >
            {endSheet.createProfile}
          </ActionButton>
          <button type='button' className='body2-regular text-text-tertiary h-12 w-full' onClick={onEnd}>
            {endSheet.end}
          </button>
        </>
      }
    >
      <div className='h-[366px] shrink-0'>
        <OwnerTourFeatureCards edgeClassName='first:ml-[78px] last:mr-[78px]' />
      </div>
      <div className='flex shrink-0 flex-col items-center gap-1 px-4 pt-11 pb-7 text-center'>
        <h2 className='h3-extrabold text-text-primary break-keep'>{endSheet.title}</h2>
        <p className='body2-regular text-text-secondary break-keep'>{endSheet.description}</p>
      </div>
    </OwnerTourSheet>
  );
}

export { OwnerTourEndSheet };
