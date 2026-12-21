'use client';

import type { GuardianLinkedKindergarten } from '../model/guardianKindergartenConnection';
import { useGuardianDiarySegment } from '../model/guardianDiarySegment';
import { GuardianDiarySegmentFrame } from './GuardianDiarySegmentFrame';
import { GuardianKindergartenHomeSegment } from './GuardianKindergartenHomeSegment';
import { GuardianNoticeHistoryButton } from './GuardianNoticeHistoryButton';
import { GuardianNoticeMonth } from './GuardianNoticeMonth';

export const GuardianKindergartenDisconnectedState = ({
  kindergarten,
}: {
  kindergarten: GuardianLinkedKindergarten;
}) => {
  const { isList } = useGuardianDiarySegment();
  return (
    <GuardianDiarySegmentFrame>
      <div className='flex min-h-0 w-full flex-1 flex-col overflow-y-auto pb-(--bottom-bar-height)'>
        <GuardianKindergartenHomeSegment />
        <GuardianNoticeMonth kindergarten={kindergarten} isDisconnected />
        <div
          className={
            isList ? 'mt-auto shrink-0 px-4 pt-5 pb-[108px]' : 'border-line-100 shrink-0 border-t-8 px-4 pt-5 pb-24'
          }
        >
          <GuardianNoticeHistoryButton />
        </div>
      </div>
    </GuardianDiarySegmentFrame>
  );
};
