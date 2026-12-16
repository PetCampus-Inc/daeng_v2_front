'use client';

import { ActionButton, Icon } from '@knockdog/ui';

import { DogProfileAvatar } from '@shared/ui/dog-profile-avatar';
import { BottomSheet } from '@shared/ui/bottom-sheet';

interface NoticeFollowUpDog {
  name: string;
  imageUrl?: string | null;
}

interface NoticeSentFollowUpSheetProps {
  isOpen: boolean;
  kind: 'sent' | 'scheduled';
  dogName: string;
  timeLabel?: string;
  remainingCount: number;
  nextDog: NoticeFollowUpDog;
  onLater: () => void;
  onNext: () => void;
  onClose: () => void;
}

function NoticeSentFollowUpSheet({
  isOpen,
  kind,
  dogName,
  timeLabel,
  remainingCount,
  nextDog,
  onLater,
  onNext,
  onClose,
}: NoticeSentFollowUpSheetProps) {
  const title = kind === 'scheduled' ? `${dogName} 알림장을 ${timeLabel}에 보낼게요` : `${dogName} 알림장을 보냈어요`;

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Body className='gap-3 px-0 pb-[max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px))]'>
          <BottomSheet.Handle />
          <div className='flex flex-col gap-3 px-4 py-3.5'>
            <div className='bg-fill-primary-500 flex size-9 items-center justify-center rounded-full'>
              <Icon icon={kind === 'scheduled' ? 'Clock' : 'Check'} className='size-5 text-white' />
            </div>
            <div className='flex flex-col gap-1.5 pl-1'>
              <p className='h2-extrabold text-text-primary'>{title}</p>
              <p className='body1-regular text-text-secondary'>
                아직 보내지 않은 알림장이 {remainingCount}건 남았어요.
              </p>
            </div>
          </div>
          <div className='px-4'>
            <div className='bg-primitive-neutral-100 radius-r3 flex items-center gap-3 p-3'>
              <DogProfileAvatar name={nextDog.name} imageUrl={nextDog.imageUrl ?? undefined} className='size-[52px]' />
              <div className='flex min-w-0 flex-col gap-0.5'>
                <p className='caption1-semibold text-text-tertiary'>다음 강아지</p>
                <p className='text-text-primary text-[18px] leading-[26px] font-semibold'>{nextDog.name}</p>
              </div>
            </div>
          </div>
          <div className='flex gap-2 px-4 pt-5 pb-5'>
            <ActionButton
              type='button'
              variant='secondaryLine'
              size='large'
              className='min-w-0 flex-1 font-bold'
              onClick={onLater}
            >
              나중에 쓰기
            </ActionButton>
            <ActionButton
              type='button'
              variant='primaryFill'
              size='large'
              className='min-w-0 flex-1 font-bold'
              onClick={onNext}
            >
              다음 강아지 쓰기
            </ActionButton>
          </div>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
}

export { NoticeSentFollowUpSheet };
