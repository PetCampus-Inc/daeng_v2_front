'use client';

import { guardianKindergartenEmptyContent } from '@views/guardian-kindergarten-page/config/guardianKindergartenEmptyContent';

import { GuardianLogEmpty } from './GuardianLogEmpty';

function GuardianKindergartenEmptyState() {
  const content = guardianKindergartenEmptyContent;
  return <GuardianLogEmpty content={content} description={content.description} />;
}

export { GuardianKindergartenEmptyState };
