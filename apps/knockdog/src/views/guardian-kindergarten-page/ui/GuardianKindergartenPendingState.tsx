'use client';

import { guardianKindergartenPendingContent } from '@views/guardian-kindergarten-page/config/guardianKindergartenPendingContent';
import type { GuardianLinkedKindergarten } from '@views/guardian-kindergarten-page/model/guardianKindergartenConnection';

import { GuardianLogEmpty } from './GuardianLogEmpty';
import { GuardianLinkedKindergartenCard } from './GuardianLinkedKindergartenCard';

interface GuardianKindergartenPendingStateProps {
  kindergarten: GuardianLinkedKindergarten;
}

function GuardianKindergartenPendingState({ kindergarten }: GuardianKindergartenPendingStateProps) {
  const content = guardianKindergartenPendingContent;
  return (
    <GuardianLogEmpty content={content} description={content.descriptionLines.join('\n')}>
      <GuardianLinkedKindergartenCard kindergarten={kindergarten} />
    </GuardianLogEmpty>
  );
}

export { GuardianKindergartenPendingState };
