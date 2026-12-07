import { Divider } from '@knockdog/ui';
import { useRef } from 'react';
import { KindergartenTabs } from '@widgets/kindergarten-tabs';
import { KindergartenSummary, SaveButton } from '@features/kindergarten-main';
import { KindergartenMemoSection } from '@features/memo';
import type { KindergartenMain } from '@entities/kindergarten';
import { useTitleScrolledOut } from '../model/useTitleScrolledOut';
import { DETAIL_HEADER_HEIGHT, KindergartenItemSheetHeader } from './KindergartenItemSheetHeader';
import { KindergartenSheetActions } from './KindergartenSheetActions';

interface KindergartenDetailProps extends KindergartenMain {
  onPhoneCall: () => void;
  onShare: () => void;
  onClose: () => void;
  onBookmarkClick: (id: string, bookmarked: boolean) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

/**
 * 바텀시트를 끝까지 올렸을 때의 유치원 상세 (S-02)
 * 정보 영역은 S-01 카드와 같고(거리만 숨김), 이름이 화면 밖으로 나가면 상단 헤더가 이름·저장·닫기로 바뀌며 탭은 헤더 밑에 고정된다.
 */
export function KindergartenDetail({
  onPhoneCall,
  onShare,
  onClose,
  onBookmarkClick,
  activeTab,
  setActiveTab,
  ...kindergarten
}: KindergartenDetailProps) {
  const scrollableContentRef = useRef<HTMLDivElement>(null);
  const { titleRef, isScrolledOut } = useTitleScrolledOut(scrollableContentRef);

  const handleBookmarkClick = () => onBookmarkClick(kindergarten.id, kindergarten.bookmarked);

  return (
    <div className='relative flex h-full flex-col bg-white'>
      <KindergartenItemSheetHeader
        title={kindergarten.title}
        saved={kindergarten.bookmarked}
        visible={isScrolledOut}
        onSave={handleBookmarkClick}
        onClose={onClose}
      />

      <div ref={scrollableContentRef} className='flex-1 overflow-y-auto'>
        <KindergartenSummary
          {...kindergarten}
          titleRef={titleRef}
          showDistance={false}
          className='pt-x6 pb-x5'
          onReviewClick={() => setActiveTab('후기')}
          actions={
            <>
              <SaveButton variant='bookmark' saved={kindergarten.bookmarked} onClick={handleBookmarkClick} />
              <SaveButton variant='close' onClick={onClose} />
            </>
          }
        >
          <KindergartenMemoSection kindergartenId={kindergarten.id} isSaved={kindergarten.bookmarked} />
        </KindergartenSummary>
        {/* Divider */}
        <Divider size='thick' />
        {/* 세부 컨텐츠 영역 */}
        {/* 탭 */}
        <KindergartenTabs
          kindergartenId={kindergarten.id}
          schoolId={kindergarten.schoolId}
          scrollableDivRef={scrollableContentRef}
          stickyOffset={DETAIL_HEADER_HEIGHT}
          value={activeTab}
          onValueChange={setActiveTab}
        />
      </div>

      {/* 하단 고정 버튼 영역 */}
      <KindergartenSheetActions onShare={onShare} onPhoneCall={onPhoneCall} phoneDisabled={!kindergarten.phoneNumber} />
    </div>
  );
}
