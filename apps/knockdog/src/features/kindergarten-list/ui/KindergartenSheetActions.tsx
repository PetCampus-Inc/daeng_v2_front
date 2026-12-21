'use client';

import { ActionButton, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface KindergartenSheetActionsProps {
  onShare: () => void;
  onPhoneCall: () => void;
  /** 대표 번호가 없으면 전화하기를 막는다 */
  phoneDisabled?: boolean;
  /** 하단 Safe Area를 이 영역이 직접 비울지 여부. 화면 레이아웃이 이미 비우는 풀페이지 상세에서는 false */
  includeSafeArea?: boolean;
}

/**
 * 바텀시트(S-01)와 상세(S-02, 시트 안·풀페이지) 하단 공유하기·전화하기 버튼 영역
 * 공유하기는 OS 공유 시트, 전화하기는 전화 앱 연결 시트를 연다.
 */
function KindergartenSheetActions({
  onShare,
  onPhoneCall,
  phoneDisabled = false,
  includeSafeArea = true,
}: KindergartenSheetActionsProps) {
  return (
    <div
      data-vaul-no-drag
      className={cn(
        'px-x5 pt-x3 flex items-center gap-[9px] bg-white',
        includeSafeArea ? 'pb-[calc(env(safe-area-inset-bottom)+6px)]' : 'pb-[6px]'
      )}
    >
      {/* ActionButton 기본 글씨(body2-regular)·색보다 Figma의 Bold·회색(#8c8c94)이 먼저 적용되도록 `!`를 붙인다. text-tertiary 토큰은 #70727c라 Figma와 달라 fill-secondary-500을 쓴다 */}
      <ActionButton variant='tertiaryFill' className='body2-bold! text-fill-secondary-500! gap-x2' onClick={onShare}>
        <Icon icon='Share' className='size-x5' />
        공유하기
      </ActionButton>
      <ActionButton variant='primaryFill' className='body2-bold! gap-x1' disabled={phoneDisabled} onClick={onPhoneCall}>
        <Icon icon='CallLine' className='size-x5' />
        전화하기
      </ActionButton>
    </div>
  );
}

export { KindergartenSheetActions };
