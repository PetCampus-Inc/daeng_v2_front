'use client';

import { useState } from 'react';
import { GuardianHistoryPetSelector } from '@views/guardian-kindergarten-history-page/ui/GuardianHistoryPetSelector';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { route } from '@shared/constants/route';
import { useStackNavigation } from '@shared/lib/bridge';
import { guardianKindergartenNoPetContent } from '../config/guardianKindergartenNoPetContent';
import { DogProfileAvatar } from '@shared/ui/dog-profile-avatar';
import { NotificationBell } from '@shared/ui/notification-bell';

export const GuardianKindergartenHeader = ({ hasUnreadAlarm }: { hasUnreadAlarm: boolean }) => {
  const { push } = useStackNavigation();
  const { pets, selectedPet, setSelectedPetId } = useGuardianSelectedPet();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <header className='bg-bg-0 relative z-20 shrink-0 pt-(--safe-area-inset-top,0px)'>
      <div className='border-line-100 flex h-16 items-center justify-between border-b pr-4 pl-6'>
        <h1 className='h3-extrabold text-text-primary'>똑독로그</h1>
        <NotificationBell
          hasUnread={hasUnreadAlarm}
          onClick={() => push({ pathname: route.notification.root })}
          className='p-1.5'
        />
      </div>
      {selectedPet ? (
        <GuardianHistoryPetSelector
          showIcon
          pets={pets}
          selectedPet={selectedPet}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          onSelect={setSelectedPetId}
        />
      ) : (
        <div className='flex items-center gap-4 rounded-b-[20px] px-6 py-5 shadow-[0_11px_24px_rgba(235,213,189,0.1)]'>
          <DogProfileAvatar
            name={guardianKindergartenNoPetContent.headerTitle}
            className='size-[52px]'
            pawClassName='text-fill-secondary-300'
          />
          <span className='h3-extrabold text-text-primary'>{guardianKindergartenNoPetContent.headerTitle}</span>
        </div>
      )}
    </header>
  );
};
