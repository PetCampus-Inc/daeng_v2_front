'use client';

import { useState } from 'react';
import { GuardianHistoryPetSelector } from '@views/guardian-kindergarten-history-page/ui/GuardianHistoryPetSelector';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { route } from '@shared/constants/route';
import { useStackNavigation } from '@shared/lib/bridge';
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
      {selectedPet && (
        <GuardianHistoryPetSelector
          showIcon
          pets={pets}
          selectedPet={selectedPet}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          onSelect={setSelectedPetId}
        />
      )}
    </header>
  );
};
