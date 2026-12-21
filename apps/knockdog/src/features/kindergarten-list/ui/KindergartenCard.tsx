'use client';

import { KindergartenSummary, SaveButton } from '@features/kindergarten-main';
import type { KindergartenMain } from '@entities/kindergarten';
import type { BottomSheetSnapPoint } from './KindergartenItemSheet';
import { KindergartenSheetActions } from './KindergartenSheetActions';

interface KindergartenCardProps extends KindergartenMain {
  /** 위치 권한이 허용돼 거리를 보여줄 수 있는지 */
  showDistance: boolean;
  onBookmarkClick: (id: string, bookmarked: boolean) => void;
  onPhoneCall: () => void;
  onShare: () => void;
  onClose: () => void;
  setActiveSnapPoint: (snapPoint: BottomSheetSnapPoint) => void;
  setActiveTab: (tab: string) => void;
}

/**
 * 지도 바텀시트 카드 (S-01)
 * 정보 영역은 상세 상단(S-02)과 같은 KindergartenSummary를 쓰고, 거리는 이 카드에서만 보여준다.
 */
export function KindergartenCard({
  showDistance,
  onBookmarkClick,
  onPhoneCall,
  onShare,
  onClose,
  setActiveSnapPoint,
  setActiveTab,
  ...kindergarten
}: KindergartenCardProps) {
  const handleReviewClick = () => {
    setActiveSnapPoint(1); // 시트 확대 (snapPoint[1])
    setActiveTab('후기'); // 후기 탭 활성화
  };

  const handleExpand = () => {
    setActiveSnapPoint(1); // 시트 확대 (스와이프로 확장하는 것과 동일)
  };

  return (
    <>
      <div onClick={handleExpand}>
        <KindergartenSummary
          {...kindergarten}
          showDistance={showDistance}
          className='pb-x2_5'
          onReviewClick={handleReviewClick}
          onPhotoClick={handleExpand}
          actions={
            <div className='gap-x3 flex items-center' onClick={(event) => event.stopPropagation()}>
              <SaveButton
                variant='bookmark'
                saved={kindergarten.bookmarked}
                onClick={() => onBookmarkClick(kindergarten.id, kindergarten.bookmarked)}
              />
              <SaveButton variant='close' onClick={onClose} />
            </div>
          }
        />
      </div>

      <KindergartenSheetActions onShare={onShare} onPhoneCall={onPhoneCall} phoneDisabled={!kindergarten.phoneNumber} />
    </>
  );
}
