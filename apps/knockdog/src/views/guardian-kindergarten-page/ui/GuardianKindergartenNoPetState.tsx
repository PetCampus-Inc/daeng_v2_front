'use client';

import { ActionButton } from '@knockdog/ui';

import { guardianKindergartenNoPetContent } from '@views/guardian-kindergarten-page/config/guardianKindergartenNoPetContent';
import { useStackNavigation } from '@shared/lib/bridge';

import { GuardianLogEmpty } from './GuardianLogEmpty';

function GuardianKindergartenNoPetState() {
  const { push } = useStackNavigation();

  const handleRegisterClick = () => {
    push({ pathname: guardianKindergartenNoPetContent.petRegisterPath });
  };

  const content = guardianKindergartenNoPetContent;
  return (
    <GuardianLogEmpty content={content} description={content.description} hasNoPet>
      <ActionButton variant='primaryFill' size='large' className='w-auto' onClick={handleRegisterClick}>
        {content.ctaLabel}
      </ActionButton>
    </GuardianLogEmpty>
  );
}

export { GuardianKindergartenNoPetState };
