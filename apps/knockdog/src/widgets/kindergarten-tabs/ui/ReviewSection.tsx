'use client';

import { useRef, useState } from 'react';
import { ActionButton, Icon, SegmentedControl, SegmentedControlItem } from '@knockdog/ui';
import { useParams } from 'next/navigation';
import { useQueryState } from 'nuqs';

import {
  DUPLICATE_KNOCKDOG_REVIEW_REPORT_MESSAGE,
  deleteKnockdogReview,
  hasKnockdogReviewReport,
  KnockdogReviewList,
  KnockdogReviewSortButton,
  ReviewAiSummary,
  ReviewCard,
  ReviewRatingSummary,
  sortKnockdogReviews,
  toggleKnockdogReviewHelpful,
  toCompleteReviewSummary,
  useKnockdogRatingCounts,
  useKnockdogReviews,
  useSchoolReviewQuery,
  useSchoolReviewSummaryQuery,
  useDeleteSchoolReview,
  useSetSchoolReviewHelpful,
  type KnockdogReviewSort,
} from '@features/review';
import { useReviewQuery } from '@features/review/api/useReviewQuery';
import { useManagedKindergarten } from '@features/role-conversion';
import { parseSchoolId, type ReviewListResponse, type SchoolReviewSummary } from '@entities/review';
import { useUserStore } from '@entities/user';
import { useInfiniteScroll } from '@shared/lib';
import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner, LoadingSpinner } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

type ReviewSource = 'knockdog' | 'blog';

function formatReviewCount(count: number) {
  return count.toLocaleString('ko-KR');
}

function getBlogReviewCount(pages: ReviewListResponse[] | undefined) {
  const firstPage = pages?.[0];
  if (typeof firstPage?.totalCount === 'number') return firstPage.totalCount;
  const paging = firstPage?.paging;
  if (!paging) return null;
  if (typeof paging.totalCount === 'number') return paging.totalCount;
  if (!paging.hasNext) return pages?.reduce((count, page) => count + page.reviews.length, 0) ?? 0;
  return null;
}

/** 삭제 확인창과 실패 안내창의 문구. 앱 확인창과 웹 확인창이 같이 쓴다. */
const DELETE_CONFIRM_COPY = { title: '해당 리뷰를 삭제할까요?', cancelLabel: '닫기', confirmLabel: '삭제' };
const DELETE_FAILURE_COPY = {
  title: '리뷰를 삭제하지 못했어요',
  description: '잠시 후 다시 시도해 주세요.',
  cancelLabel: '닫기',
  confirmLabel: '다시 시도',
};

function ReviewSourceLabel({ label, count }: { label: string; count: number | null }) {
  return (
    <span className='inline-flex items-center gap-1'>
      <span>{label}</span>
      {count != null ? <span>{formatReviewCount(count)}</span> : null}
    </span>
  );
}

/** `?tab=후기&knockdogReview=1` 이면 리뷰 목록과 작성 화면 플로우를 보여 준다. */
function KnockdogReviewEmpty({ onWriteClick, writeLabel }: { onWriteClick: () => void; writeLabel: string | null }) {
  return (
    <div className='gap-x4 flex flex-col items-center px-4'>
      <div className='mt-x3 flex size-[200px] items-center justify-center'>
        {/* eslint-disable-next-line @next/next/no-img-element -- 빈 후기 일러스트 SVG */}
        <img src='/images/img_empty_knockdog_review.svg' alt='' />
      </div>
      <div className='gap-x1 flex flex-col items-center text-center'>
        <p className='body1-bold text-text-primary'>유치원 이용 후기를 남겨 주세요!</p>
        <p className='body2-regular text-text-secondary'>리뷰가 다른 보호자에게 도움이 될 수 있어요.</p>
      </div>
      {writeLabel ? (
        <ActionButton type='button' className='body2-bold! radius-r2! w-auto' onClick={onWriteClick}>
          {writeLabel}
        </ActionButton>
      ) : null}
    </div>
  );
}

function ReviewSummaryPending() {
  return <DelayedLoadingSpinner isLoading layout='inline' className='py-6' />;
}

function ReviewSummaryError({ isRetrying, onRetry }: { isRetrying: boolean; onRetry: () => void }) {
  return (
    <div className='flex flex-col items-center gap-3 py-4'>
      <p className='body2-regular text-text-secondary text-center'>리뷰 요약을 불러오지 못했어요</p>
      <ActionButton type='button' size='small' disabled={isRetrying} onClick={onRetry}>
        다시 시도
      </ActionButton>
    </div>
  );
}

function KnockdogReviewHeader({
  summary,
  isSummaryPending,
  isSummaryFailed,
  isSummaryRetrying,
  onRetrySummary,
  sort,
  onSortChange,
  onWriteClick,
  bannerLabel,
}: {
  summary: SchoolReviewSummary | null;
  isSummaryPending: boolean;
  isSummaryFailed: boolean;
  isSummaryRetrying: boolean;
  onRetrySummary: () => void;
  sort: KnockdogReviewSort;
  onSortChange: (sort: KnockdogReviewSort) => void;
  onWriteClick: () => void;
  /** 리뷰 작성 배너 버튼 문구. null이면 배너를 그리지 않는다. */
  bannerLabel: string | null;
}) {
  return (
    <>
      <div className='gap-x6 flex flex-col px-4'>
        {summary ? (
          <>
            <ReviewRatingSummary summary={summary} />
            <ReviewAiSummary summary={summary} />
          </>
        ) : isSummaryFailed ? (
          <ReviewSummaryError isRetrying={isSummaryRetrying} onRetry={onRetrySummary} />
        ) : isSummaryPending ? (
          <ReviewSummaryPending />
        ) : null}
        {bannerLabel ? (
          <div className='radius-r3 bg-fill-primary-50 gap-x2 p-x4 flex items-center'>
            <div className='gap-x1 flex min-w-0 flex-1 flex-col justify-center'>
              <p className='label-semibold text-text-primary'>다녀온 유치원이라면 리뷰를 남겨 주세요!</p>
              <p className='caption1-regular text-text-secondary'>작성한 리뷰가 다른 보호자에게 도움이 될 수 있어요.</p>
            </div>
            <ActionButton
              type='button'
              size='small'
              className='caption2-semibold! radius-r2! h-[30px]! shrink-0'
              onClick={onWriteClick}
            >
              {bannerLabel}
            </ActionButton>
          </div>
        ) : null}
      </div>
      <div className='mt-x6 flex items-center justify-between px-4 py-2'>
        {summary ? (
          <p className='label-medium text-fill-secondary-500'>총 {summary.totalCount.toLocaleString('ko-KR')}개 리뷰</p>
        ) : (
          <span />
        )}
        <KnockdogReviewSortButton value={sort} onChange={onSortChange} />
      </div>
    </>
  );
}

const Header = () => (
  <div className='flex items-center gap-2'>
    <Icon icon='NaverFill' className='size-6' />
    <span className='body1-bold'>블로그 리뷰</span>
  </div>
);

const LoadingState = ({ isLoading }: { isLoading: boolean }) => (
  <DelayedLoadingSpinner isLoading={isLoading} layout='inline' className='py-8' />
);

const ErrorState = () => (
  <div className='flex justify-center py-8'>
    <span className='text-text-tertiary'>리뷰를 불러올 수 없습니다.</span>
  </div>
);

const EmptyState = () => (
  <div className='flex justify-center py-8'>
    <span className='text-text-tertiary'>아직 등록된 리뷰가 없습니다.</span>
  </div>
);

interface ReviewSectionProps {
  kindergartenId?: string;
  schoolId?: number | string | null;
  onScrollTop?: () => void;
}

export const ReviewSection = function ReviewSection({ kindergartenId, schoolId, onScrollTop }: ReviewSectionProps) {
  const params = useParams<{ id: string }>();
  const [knockdogReview] = useQueryState('knockdogReview');
  const id = kindergartenId ?? params?.id;

  if (!id) throw new Error('Company ID is required for review section');

  const { isManaged } = useManagedKindergarten(id, parseSchoolId(schoolId));

  const { push } = useStackNavigation();
  const showKnockdogReviewMock = knockdogReview === '1';
  const [source, setSource] = useState<ReviewSource>('knockdog');
  const [knockdogReviewSort, setKnockdogReviewSort] = useState<KnockdogReviewSort>('latest');
  const [deleteDialog, setDeleteDialog] = useState<'confirm' | 'failure' | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const isDeletingRef = useRef(false);
  const reporterId = useUserStore((state) => state.user?.userId) ?? '';
  const knockdogReviews = useKnockdogReviews();
  const knockdogRatingCountsFromStore = useKnockdogRatingCounts();
  const {
    data,
    isLoading,
    isError,
    isFetching,
    isFetchNextPageError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useReviewQuery(id);
  const { lastElementCallback } = useInfiniteScroll({
    hasNextPage: hasNextPage && !isFetchNextPageError,
    isFetchingNextPage,
    fetchNextPage,
  });
  const {
    data: schoolReviewData,
    isLoading: isSchoolReviewLoading,
    isError: isSchoolReviewError,
    hasNextPage: hasNextSchoolReviewPage,
    isFetchingNextPage: isFetchingNextSchoolReviewPage,
    fetchNextPage: fetchNextSchoolReviewPage,
  } = useSchoolReviewQuery(schoolId, knockdogReviewSort, !showKnockdogReviewMock);
  const {
    data: schoolReviewSummary,
    isError: isSchoolReviewSummaryError,
    isFetching: isSchoolReviewSummaryFetching,
    refetch: refetchSchoolReviewSummary,
  } = useSchoolReviewSummaryQuery(schoolId, !showKnockdogReviewMock);
  const { mutateAsync: removeSchoolReview } = useDeleteSchoolReview();
  const { mutate: setSchoolReviewHelpful } = useSetSchoolReviewHelpful();
  const { lastElementCallback: schoolReviewLastElementCallback } = useInfiniteScroll({
    hasNextPage: hasNextSchoolReviewPage,
    isFetchingNextPage: isFetchingNextSchoolReviewPage,
    fetchNextPage: fetchNextSchoolReviewPage,
  });

  const allReviews = data?.pages.flatMap((page) => page.reviews) ?? [];
  const blogReviewCount = getBlogReviewCount(data?.pages);
  const schoolReviews = schoolReviewData?.pages.flatMap((page) => page.items) ?? [];
  const hasSchool = parseSchoolId(schoolId) != null;
  const isApiReview = !showKnockdogReviewMock && hasSchool;
  const summary = showKnockdogReviewMock
    ? toCompleteReviewSummary(knockdogRatingCountsFromStore)
    : (schoolReviewSummary ?? null);
  const isSummaryFailed = isApiReview && summary == null && isSchoolReviewSummaryError;
  const isSummaryPending = isApiReview && summary == null && !isSchoolReviewSummaryError;
  const knockdogReviewCount = showKnockdogReviewMock
    ? (summary?.totalCount ?? 0)
    : !hasSchool
      ? 0
      : (summary?.totalCount ?? null);
  const canWriteNew = !isManaged && (showKnockdogReviewMock || !hasSchool || summary?.canWrite === true);
  const writeLabel = isManaged
    ? null
    : canWriteNew
      ? '리뷰 작성하기'
      : summary?.myReviewId != null
        ? '리뷰 수정하기'
        : null;
  /** 리뷰 작성 배너는 새로 쓸 수 있을 때만 보여 준다. (이미 쓴 리뷰의 수정은 내 리뷰 더보기 메뉴에서 한다.) */
  const bannerLabel = canWriteNew ? '리뷰 쓰기' : null;
  const handleRetrySummary = () => {
    void refetchSchoolReviewSummary();
  };
  const handleWriteReview = () => {
    if (isManaged) return;
    if (showKnockdogReviewMock || !hasSchool) {
      push({ pathname: `/kindergarten/${id}/write-review` });
      return;
    }
    if (!summary) return;
    if (!summary.canWrite) {
      if (summary.myReviewId == null) return;
      push({ pathname: `/kindergarten/${id}/edit-review/${summary.myReviewId}` });
      return;
    }
    push({ pathname: `/kindergarten/${id}/write-review` });
  };
  const handleEditReview = (reviewId: string) => {
    push({ pathname: `/kindergarten/${id}/edit-review/${reviewId}` });
  };
  const handleReportReview = (reviewId: string) => {
    const reportedByMe = schoolReviews.some((review) => review.id === reviewId && review.reportedByMe);
    if (reportedByMe || hasKnockdogReviewReport(reviewId, reporterId)) {
      toast({
        title: DUPLICATE_KNOCKDOG_REVIEW_REPORT_MESSAGE,
        nativeTitle: DUPLICATE_KNOCKDOG_REVIEW_REPORT_MESSAGE,
        position: 'bottom',
      });
      return;
    }

    push({ pathname: `/kindergarten/${id}/report-review`, query: { reviewId } });
  };
  const sortedKnockdogReviews = sortKnockdogReviews(knockdogReviews, knockdogReviewSort);

  const handleHelpfulToggle = (reviewId: string) => {
    if (showKnockdogReviewMock) {
      toggleKnockdogReviewHelpful(reviewId);
      return;
    }

    const review = schoolReviews.find((item) => item.id === reviewId);
    const parsedSchoolId = parseSchoolId(schoolId);
    const parsedReviewId = parseSchoolId(reviewId);
    if (!review || review.isMine || parsedSchoolId == null || parsedReviewId == null) return;

    setSchoolReviewHelpful(
      { schoolId: parsedSchoolId, reviewId: parsedReviewId, enabled: !review.isHelpful },
      {
        onError: () => {
          toast({
            title: '도움돼요를 반영하지 못했어요',
            nativeTitle: '도움돼요를 반영하지 못했어요',
            position: 'bottom',
          });
        },
      }
    );
  };

  /** 삭제 요청을 보낸다. 성공하면 토스트를 보여주고, 실패하면 실패 안내창을 연다. */
  const deleteReview = async (targetId: string) => {
    if (isDeletingRef.current) return;
    isDeletingRef.current = true;

    try {
      if (showKnockdogReviewMock) {
        await deleteKnockdogReview(targetId);
      } else {
        const parsedSchoolId = parseSchoolId(schoolId);
        const parsedReviewId = parseSchoolId(targetId);
        if (parsedSchoolId == null || parsedReviewId == null) throw new Error('review required');
        await removeSchoolReview({ schoolId: parsedSchoolId, reviewId: parsedReviewId });
      }
    } catch {
      isDeletingRef.current = false;
      await openDeleteDialog(targetId, 'failure');
      return;
    }

    isDeletingRef.current = false;
    toast({
      title: '유치원 이용 리뷰를 삭제했어요',
      nativeTitle: '유치원 이용 리뷰를 삭제했어요',
      position: 'bottom',
    });
  };

  /**
   * 삭제 확인창(또는 실패 안내창)을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다.
   * 앱·웹 모두 확인을 누르면 창이 바로 닫히고 삭제 요청이 시작된다.
   */
  const openDeleteDialog = async (reviewId: string, stage: 'confirm' | 'failure') => {
    const copy = stage === 'confirm' ? DELETE_CONFIRM_COPY : DELETE_FAILURE_COPY;
    const result = await openConfirmDialog(copy);
    if (result.status === 'pending') return;

    if (result.status === 'unavailable') {
      setDeleteTargetId(reviewId);
      setDeleteDialog(stage);
      return;
    }

    if (result.action === 'confirm') void deleteReview(reviewId);
  };

  const handleDeleteReview = (reviewId: string) => {
    openDeleteDialog(reviewId, 'confirm');
  };

  const handleCloseDeleteDialog = () => {
    setDeleteDialog(null);
    setDeleteTargetId(null);
  };

  /** 웹 확인창에서 확인을 누르면 창을 바로 닫고 삭제 요청을 시작한다 */
  const handleConfirmDelete = () => {
    const targetId = deleteTargetId;
    handleCloseDeleteDialog();
    if (targetId) void deleteReview(targetId);
  };

  const renderKnockdogContent = () => {
    if (!showKnockdogReviewMock && isSchoolReviewLoading && !schoolReviewData) return <LoadingState isLoading />;
    if (!showKnockdogReviewMock && isSchoolReviewError) return <ErrorState />;

    const reviews = showKnockdogReviewMock
      ? sortedKnockdogReviews.map((review) => ({
          ...review,
          reportedByMe: review.reportedByMe || hasKnockdogReviewReport(review.id, reporterId),
        }))
      : schoolReviews;
    if (reviews.length === 0) {
      return (
        <>
          {isSummaryFailed ? (
            <div className='px-4'>
              <ReviewSummaryError isRetrying={isSchoolReviewSummaryFetching} onRetry={handleRetrySummary} />
            </div>
          ) : isSummaryPending ? (
            <ReviewSummaryPending />
          ) : null}
          <KnockdogReviewEmpty onWriteClick={handleWriteReview} writeLabel={writeLabel} />
        </>
      );
    }

    return (
      <>
        <KnockdogReviewHeader
          summary={summary}
          isSummaryPending={isSummaryPending}
          isSummaryFailed={isSummaryFailed}
          isSummaryRetrying={isSchoolReviewSummaryFetching}
          onRetrySummary={handleRetrySummary}
          sort={knockdogReviewSort}
          onSortChange={setKnockdogReviewSort}
          onWriteClick={handleWriteReview}
          bannerLabel={bannerLabel}
        />
        <KnockdogReviewList
          reviews={reviews}
          lastItemRef={showKnockdogReviewMock ? undefined : schoolReviewLastElementCallback}
          onHelpfulToggle={handleHelpfulToggle}
          onEdit={handleEditReview}
          onDelete={handleDeleteReview}
          onReport={handleReportReview}
        />
        {!showKnockdogReviewMock && isFetchingNextSchoolReviewPage ? (
          <div className='flex justify-center py-4'>
            <LoadingSpinner layout='inline' />
          </div>
        ) : null}
        <ConfirmDialog
          isOpen={deleteDialog === 'confirm'}
          {...DELETE_CONFIRM_COPY}
          closeOnOutside
          onClose={handleCloseDeleteDialog}
          onConfirm={handleConfirmDelete}
        />
        <ConfirmDialog
          isOpen={deleteDialog === 'failure'}
          {...DELETE_FAILURE_COPY}
          onClose={handleCloseDeleteDialog}
          onConfirm={handleConfirmDelete}
        />
      </>
    );
  };

  const handleSourceChange = (value: string) => {
    if (value === 'knockdog' || value === 'blog') setSource(value);
  };

  const renderContent = () => {
    if (isLoading) return <LoadingState isLoading={isLoading} />;
    if (isError && !data) {
      return (
        <div className='flex flex-col items-center'>
          <ErrorState />
          <ActionButton type='button' size='small' disabled={isFetching} onClick={() => void refetch()}>
            다시 시도
          </ActionButton>
        </div>
      );
    }
    if (allReviews.length === 0) return <EmptyState />;

    return (
      <div className='flex flex-col gap-5'>
        {allReviews.map((review, index) => (
          <div key={review.reviewIdx} ref={index === allReviews.length - 1 ? lastElementCallback : null}>
            <ReviewCard {...review} />
          </div>
        ))}

        {isFetchingNextPage ? (
          <div className='flex justify-center py-4'>
            <LoadingSpinner layout='inline' />
          </div>
        ) : isFetchNextPageError ? (
          <div className='flex justify-center'>
            <ActionButton type='button' size='small' onClick={() => void fetchNextPage()}>
              추가 리뷰 다시 불러오기
            </ActionButton>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className='flex flex-col pb-12'>
      <div className='px-4 pt-6 pb-6'>
        <SegmentedControl value={source} onValueChange={handleSourceChange}>
          <SegmentedControlItem value='knockdog'>
            <ReviewSourceLabel label='똑독 리뷰' count={knockdogReviewCount} />
          </SegmentedControlItem>
          <SegmentedControlItem value='blog'>
            <ReviewSourceLabel label='블로그 리뷰' count={blogReviewCount} />
          </SegmentedControlItem>
        </SegmentedControl>
      </div>

      {source === 'knockdog' ? (
        renderKnockdogContent()
      ) : (
        <div className='flex flex-col gap-7 px-4'>
          <div className='flex flex-col gap-3'>
            <Header />
            {renderContent()}
          </div>

          {allReviews.length > 0 ? (
            <button
              type='button'
              onClick={onScrollTop}
              className='label-semibold text-text-tertiary flex h-[26px] items-center justify-center gap-1'
            >
              맨 위로 가기
              <Icon icon='ChevronTop' className='size-4' />
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
};
