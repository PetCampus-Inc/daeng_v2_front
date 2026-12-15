'use client';

import { DIARY_SEGMENT, DiarySegmentedControl } from '@knockdog/ui';
import { useRequestDiaryOnboarding } from '@features/diary-onboarding';

import { useGuardianDiarySegment } from '@views/guardian-kindergarten-page/model/guardianDiarySegment';

interface GuardianKindergartenHomeSegmentProps {
  opensOnboarding?: boolean;
}

function GuardianKindergartenHomeSegment({ opensOnboarding = true }: GuardianKindergartenHomeSegmentProps) {
  const requestDiaryOnboarding = useRequestDiaryOnboarding();
  const { segment, selectSegment } = useGuardianDiarySegment();

  function handleValueChange(next: typeof segment) {
    if (opensOnboarding && next === DIARY_SEGMENT.diary) requestDiaryOnboarding();
    selectSegment(next);
  }

  return (
    <div className='webview:bottom-[calc(20px+var(--floating-banner-offset,0px))] fixed bottom-[calc(var(--bottom-bar-height,0px)+20px+var(--floating-banner-offset,0px))] left-1/2 z-40 w-[232px] -translate-x-1/2'>
      <DiarySegmentedControl className='shadow-lg' value={segment} onValueChange={handleValueChange} />
    </div>
  );
}

export { GuardianKindergartenHomeSegment };
