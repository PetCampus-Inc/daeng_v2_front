'use client';

import { useEffect, useRef, useState } from 'react';
import { Divider } from '@knockdog/ui';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { overlay, useCurrentOverlay } from 'overlay-kit';
import { useRecentKindergartenView } from '../model/useRecentKindergartenView';

import { KindergartenTabs } from '@widgets/kindergarten-tabs';
import { useKindergartenTab } from '@widgets/kindergarten-tabs/model';
import { Header } from '@widgets/Header';
import { useKindergartenMainQuery, KindergartenSummary, SaveButton } from '@features/kindergarten-main';
import { KindergartenMemoSection, useKindergartenSaveFlow } from '@features/memo';
import { toSchoolReviewHeaderRating, useSchoolReviewSummaryQuery } from '@features/review';
import { isKindergartenId } from '@entities/kindergarten';
import {
  DETAIL_HEADER_HEIGHT,
  KindergartenItemSheetHeader,
  KindergartenSheetActions,
  PhoneCallSheet,
  useTitleScrolledOut,
} from '@features/kindergarten-list';
import { useDetailBookmarkToggle } from '@features/kindergarten-list/model/useDetailBookmarkToggle';
import { useShare } from '@shared/lib/device';
import { getCurrentTxId, useNavigationResult, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { trackSchoolDetailView, useScreenAnalyticsTitle } from '@shared/lib/analytics';
import { useBasePoint, useUserStore } from '@entities/user';
import { PageError } from '@shared/ui/page-error';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { BottomCta } from '@shared/ui/bottom-cta';
import { BOTTOM_CTA_ATTRIBUTE } from '@shared/constants';

/** 기준점(현위치/집/회사) 미준비 시 거리 계산용 폴백 — 비교 상세와 동일 */
const FALLBACK_COORD = { lng: 126.883439, lat: 37.511281 };

interface DetailNavigationParams {
  entrySource?: string;
  expectsNavigationResult?: boolean;
}

/** getParams는 한 번 읽으면 비워지므로, 같은 화면이 다시 마운트돼도 진입 정보를 유지한다 */
const detailNavigationParamsByTxId = new Map<string, DetailNavigationParams>();

function readDetailNavigationParams(getParams: <T>() => T | null): DetailNavigationParams | null {
  const txId = getCurrentTxId();
  const fresh = getParams<DetailNavigationParams>();
  if (fresh) {
    if (txId) detailNavigationParamsByTxId.set(txId, fresh);
    return fresh;
  }
  return txId ? (detailNavigationParamsByTxId.get(txId) ?? null) : null;
}

function ClosedKindergartenNotice() {
  return (
    <div className='flex flex-col items-center gap-5 bg-white pb-12'>
      <Image
        src='/images/img_empty_result.png'
        alt='운영 종료 안내 이미지'
        width={200}
        height={200}
        priority
        className='block'
      />
      <div className='flex h-[80px] w-[214px] flex-col items-center gap-1'>
        <p className='h2-extrabold text-text-primary w-full text-center'>운영이 종료된 유치원이에요</p>
        <p className='body1-regular text-text-primary w-full whitespace-pre-line text-center'>
          {'이 유치원의 상세 정보는\n더 이상 제공되지 않아요.'}
        </p>
      </div>
    </div>
  );
}

function KindergartenDetailPage() {
  const scrollableDivRef = useRef<HTMLDivElement>(null);
  const { titleRef, isScrolledOut } = useTitleScrolledOut(scrollableDivRef);
  const [activeTab, setActiveTab] = useKindergartenTab();

  const params = useParams<{ id: string }>();
  const id = params?.id;
  const hasKindergartenId = isKindergartenId(id);

  const { back, getParams } = useStackNavigation();
  const currentOverlayId = useCurrentOverlay();
  const { navigateToTab } = useTabNavigation();
  const navResult = useNavigationResult<boolean>();
  const [navigationParams, setNavigationParams] = useState<DetailNavigationParams | null>(null);
  const { coord } = useBasePoint();
  const lng = coord?.lng ?? FALLBACK_COORD.lng;
  const lat = coord?.lat ?? FALLBACK_COORD.lat;

  const {
    data: kindergartenMain,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useKindergartenMainQuery({
    id,
    lng,
    lat,
    enabled: hasKindergartenId,
  });
  const { data: reviewSummary } = useSchoolReviewSummaryQuery(kindergartenMain?.schoolId);
  const headerReview = reviewSummary ? toSchoolReviewHeaderRating(reviewSummary) : null;
  const { mutate: toggleBookmark, isPending: isBookmarkPending } = useDetailBookmarkToggle({
    id,
    lng,
    lat,
  });

  const share = useShare();

  // 저장 전엔 저장 + snackbar, 저장 후엔 삭제 확인 모달을 거친다
  const { handleSaveClick } = useKindergartenSaveFlow({ toggleBookmark });

  useEffect(() => {
    setNavigationParams(readDetailNavigationParams(getParams));
  }, [getParams]);

  const isInternalEntry =
    navigationParams?.entrySource === 'kindergarten-list' || navigationParams?.entrySource === 'compare';
  const userId = useUserStore((state) => state.user?.userId);
  const trackedListingIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id || !kindergartenMain || isPending || trackedListingIdRef.current === id) return;
    trackedListingIdRef.current = id;
    const entrySource = navigationParams?.entrySource;
    trackSchoolDetailView({
      listing_id: id,
      entry_point: entrySource === 'share' ? 'share' : entrySource ? 'other' : 'unknown',
      auth_state: userId ? 'logged_in' : 'logged_out',
    });
  }, [id, isPending, kindergartenMain, navigationParams?.entrySource, userId]);

  const handleHomeClick = () => {
    if (navigationParams?.expectsNavigationResult && getCurrentTxId()) {
      navResult.send(true);
      void back();
      return;
    }

    void navigateToTab('/');
  };

  const handleBackClick = async () => {
    if (currentOverlayId) {
      overlay.close(currentOverlayId);
      return;
    }

    // 공유 링크·외부 URL 진입에는 앱 내부 스택이 없으므로 브라우저 밖으로 나가지 않고 홈으로 보낸다.
    if (!isInternalEntry) {
      await navigateToTab('/');
      return;
    }

    const wentBack = await back();
    if (!wentBack) {
      await navigateToTab('/');
    }
  };

  /** GA 화면명 = 유치원명 (v2 page_title과 동일) */
  useScreenAnalyticsTitle(kindergartenMain?.title);

  /** 최근 본 업체 저장 */
  useRecentKindergartenView(kindergartenMain);

  const renderErrorPage = (onRetry: () => void, isRetrying = false) => (
    <div className='bg-bg-0 flex h-dvh flex-col'>
      <Header>
        <Header.LeftSection>
          <Header.BackButton onClick={() => void handleBackClick()} />
          <Header.HomeButton onClick={handleHomeClick} />
        </Header.LeftSection>
      </Header>
      <PageError layout='inline' isRetrying={isRetrying} onRetry={onRetry} />
    </div>
  );

  if (!isKindergartenId(id)) {
    return renderErrorPage(() => void back());
  }

  if (isError) {
    return renderErrorPage(() => void refetch(), isFetching);
  }

  if (isPending || !kindergartenMain) {
    return (
      <div className='bg-bg-0 flex h-dvh flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={() => void handleBackClick()} />
            <Header.HomeButton onClick={handleHomeClick} />
          </Header.LeftSection>
        </Header>
        <DelayedLoadingSpinner isLoading={isPending || !kindergartenMain} layout='content' />
      </div>
    );
  }

  const isClosed = kindergartenMain.schoolStatus === 'CLOSED';

  const handleShare = () => {
    const shareData = {
      url: `${process.env.NEXT_PUBLIC_WEB_URL}/kindergarten/${kindergartenMain.id}`,
    };
    share(shareData);
  };

  const handleReviewClick = () => {
    setActiveTab('후기'); // 후기 탭 활성화
  };

  const handleBookmarkClick = () => {
    if (isBookmarkPending) return;

    handleSaveClick(kindergartenMain.id, kindergartenMain.bookmarked ?? false);
  };

  const openPhoneCallSheet = () => {
    overlay.open(({ isOpen, close }) => (
      <PhoneCallSheet phoneNumber={kindergartenMain.phoneNumber} isOpen={isOpen} close={close} />
    ));
  };

  const isSaved = kindergartenMain.bookmarked ?? false;

  return (
    <div className='relative flex min-h-0 flex-1 flex-col bg-white'>
      {/* 이름이 화면 밖으로 나가면 나타나는 상단 헤더 (S-02 B). 풀페이지에서 닫기는 뒤로가기와 같다 */}
      <KindergartenItemSheetHeader
        title={kindergartenMain.title}
        saved={isSaved}
        visible={isScrolledOut}
        onSave={handleBookmarkClick}
        onClose={() => void handleBackClick()}
      />
      <main className='flex-1 overflow-y-auto' ref={scrollableDivRef}>
        {/* 컨텐츠 영역 */}
        <div className='relative'>
          <div className='absolute top-[-50px]' />
          {/* 대표 컨텐츠 영역: 거리는 상세에서 숨기고, 사진은 최대 3장 */}
          <KindergartenSummary
            {...kindergartenMain}
            {...(headerReview ?? {})}
            titleRef={titleRef}
            className='pt-x6 pb-x5'
            hideBusinessStatus={isClosed}
            onReviewClick={handleReviewClick}
            actions={
              <>
                <SaveButton variant='bookmark' saved={isSaved} onClick={handleBookmarkClick} />
                <SaveButton variant='close' onClick={() => void handleBackClick()} />
              </>
            }
          >
            <KindergartenMemoSection kindergartenId={id} isSaved={isSaved} />
          </KindergartenSummary>
          {isClosed && <ClosedKindergartenNotice />}
          {/* Divider */}
          {!isClosed && <Divider size='thick' />}
          {/* 세부 컨텐츠 영역 */}
          {/* 탭 */}
          <KindergartenTabs
            kindergartenId={id}
            schoolId={kindergartenMain.schoolId}
            scrollableDivRef={scrollableDivRef}
            hideDetailTabs={isClosed}
            stickyOffset={DETAIL_HEADER_HEIGHT}
            value={activeTab}
            onValueChange={setActiveTab}
          />
        </div>
      </main>
      {/* 하단 고정 버튼 영역 */}
      {isClosed ? (
        <BottomCta as='aside' className='flex w-full shrink-0 bg-white px-4 pt-5'>
          <button
            type='button'
            disabled
            className='body1-bold h-14 w-full rounded-lg bg-fill-secondary-100 text-text-secondary-inverse'
          >
            운영이 종료된 곳입니다
          </button>
        </BottomCta>
      ) : (
        // 하단 Safe Area는 화면 레이아웃이 이미 비우므로 버튼 영역에서는 다시 비우지 않는다. 토스트 위치 측정용 표식을 붙인다
        <div {...{ [BOTTOM_CTA_ATTRIBUTE]: '' }} className='shrink-0'>
          <KindergartenSheetActions
            includeSafeArea={false}
            phoneDisabled={!kindergartenMain.phoneNumber}
            onShare={handleShare}
            onPhoneCall={openPhoneCallSheet}
          />
        </div>
      )}
    </div>
  );
}

export { KindergartenDetailPage };
