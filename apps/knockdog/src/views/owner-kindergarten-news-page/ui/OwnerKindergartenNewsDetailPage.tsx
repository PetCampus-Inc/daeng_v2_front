'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { overlay } from 'overlay-kit';
import { useParams } from 'next/navigation';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { formatOwnerKindergartenNewsDetailPublishedAt } from '@views/owner-kindergarten-news-page/lib/formatOwnerKindergartenNewsPublishedAt';
import { OwnerKindergartenNewsDetailFooter } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsDetailFooter';
import { OwnerKindergartenNewsDetailImageList } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsDetailImageList';
import { OwnerKindergartenNewsMoreMenu } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsMoreMenu';
import { openOwnerKindergartenNewsReadReactionSheet } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsReadReactionSheet';

import { useOwnerHomeQuery } from '@entities/owner-home';
import {
  getSchoolNews,
  parseSchoolId,
  putSchoolNewsNotice,
  schoolNewsDetailQueryKey,
  SCHOOL_NEWS_DETAIL_QUERY_KEY,
  SCHOOL_NEWS_QUERY_KEY,
  SCHOOL_NEWS_SEARCH_QUERY_KEY,
  SCHOOL_NEWS_PREVIEW_QUERY_KEY,
  useDeleteSchoolNews,
  useSchoolNewsDetailQuery,
  useSchoolNewsReadersQuery,
} from '@entities/school-news';
import { useUserStore } from '@entities/user';

import { isDemoModeActive } from '@shared/lib/demo-mode';
import { route } from '@shared/constants/route';
import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { useShare } from '@shared/lib/device';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { PageError } from '@shared/ui/page-error';
import { toast } from '@shared/ui/toast';
import { Header } from '@widgets/Header';
function showOwnerKindergartenNewsShareSuccessToast() {
  const { shareSuccessToast } = ownerKindergartenNewsContent;

  toast({
    type: 'success',
    nativeTitle: shareSuccessToast.nativeTitle,
    title: shareSuccessToast.nativeTitle,
  });
}

/**
 * 원장 유치원 소식 상세
 * - 공유: OS 공유 시트 → 완료 시 accent 토스트
 * - 더보기: 수정/삭제 (목록과 동일)
 */
function OwnerKindergartenNewsDetailPage() {
  const params = useParams<{ id: string }>();
  const newsId = params?.id;
  const { getParams, replace } = useStackNavigation();
  const hasShownSubmitToast = useRef(false);
  const share = useShare();
  const { detailPageTitle, detail } = ownerKindergartenNewsContent;
  const userId = useUserStore((state) => state.user?.userId);
  const homeQuery = useOwnerHomeQuery({ userId });
  const { data: ownerHome, isPending: isHomePending } = homeQuery;
  const schoolId = ownerHome?.school.schoolId ?? null;
  const detailQuery = useSchoolNewsDetailQuery({
    schoolId,
    newsId,
    viewer: 'OWNER',
    enabled: !isHomePending,
  });
  const { data: item, isLoading: isResolving, refetch: refetchNews } = detailQuery;
  const { data: readers } = useSchoolNewsReadersQuery({
    schoolId,
    newsId,
    enabled: Boolean(item && item.guardianTotalCount === 0),
  });
  const deleteNews = useDeleteSchoolNews(schoolId);
  const queryClient = useQueryClient();
  const isCheckingNoticeRef = useRef(false);
  const { isPending: isNoticePending, mutateAsync: updateNotice } = useMutation({
    mutationFn: putSchoolNewsNotice,
    onSuccess: async (response, { schoolId, newsId, notice }) => {
      queryClient.setQueriesData({ queryKey: schoolNewsDetailQueryKey(schoolId, newsId) }, response);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_QUERY_KEY, schoolId] }),
        queryClient.invalidateQueries({
          queryKey: [SCHOOL_NEWS_DETAIL_QUERY_KEY, schoolId],
          predicate: (query) => query.queryKey[2] !== newsId,
        }),
        queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_PREVIEW_QUERY_KEY, schoolId] }),
        queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_SEARCH_QUERY_KEY, schoolId] }),
      ]);
      const message = notice ? detail.noticeEnabledToast : detail.noticeDisabledToast;
      toast({ type: 'success', title: message, nativeTitle: message });
    },
    onError: () => toast({ title: detail.noticeFailedToast, nativeTitle: detail.noticeFailedToast }),
  });

  const news = useMemo(() => {
    if (!item) return null;

    return {
      id: item.id,
      isAnnouncement: item.isAnnouncement,
      title: item.title,
      body: item.body,
      publishedAt: item.publishedAt,
      imageUrls: item.imageUrls,
      readCount: item.readCount,
      guardianTotalCount: item.guardianTotalCount,
    };
  }, [item]);

  useEffect(() => {
    if (!news || hasShownSubmitToast.current) return;

    const submit = getParams<{ newsSubmitMode?: unknown; draftCleanupFailed?: boolean }>();
    const mode = submit?.newsSubmitMode;
    if (mode !== 'write' && mode !== 'edit') return;

    hasShownSubmitToast.current = true;
    // 체험 중에는 체험 안내 토스트가 대신 뜬다.
    if (isDemoModeActive()) return;

    const message = ownerKindergartenNewsContent[mode].submitSuccessToast.nativeTitle;
    toast({
      type: 'success',
      title: message,
      nativeTitle: message,
      description: submit?.draftCleanupFailed ? ownerKindergartenNewsContent.write.draftCleanupFailed : undefined,
    });
  }, [getParams, news]);

  useEffect(() => {
    if (item === null) toast({ title: detail.notFoundToast, icon: 'info' });
  }, [detail.notFoundToast, item]);

  const publishedAtLabel = useMemo(() => {
    if (!news) return '';
    return formatOwnerKindergartenNewsDetailPublishedAt(new Date(news.publishedAt));
  }, [news]);

  const handleShareClick = useCallback(async () => {
    if (!news) return;

    const shareUrl =
      typeof window !== 'undefined'
        ? window.location.href
        : `/owner/news/${news.id}`;

    const shared = await share({
      title: news.title,
      subject: news.title,
      message: news.title,
      url: shareUrl,
    });

    if (shared) showOwnerKindergartenNewsShareSuccessToast();
  }, [news, share]);

  const handleDelete = useCallback(
    async (id: string) => {
      if (!(await deleteNews(id))) return;
      await replace({ pathname: route.owner.news.root, params: { newsDeleted: true } });
    },
    [deleteNews, replace]
  );

  const handleNoticeClick = async () => {
    const school = parseSchoolId(schoolId);
    const id = parseSchoolId(news?.id);
    if (!news || school == null || id == null || isNoticePending || isCheckingNoticeRef.current) return;

    isCheckingNoticeRef.current = true;
    const notice = !news.isAnnouncement;
    const applyNotice = () => updateNotice({ schoolId: school, newsId: id, notice }).catch(() => undefined);

    try {
      if (notice) {
        const { data } = await getSchoolNews({ schoolId: school });
        if (data?.items?.some((item) => item.notice && item.id !== id)) {
          const options = ownerKindergartenNewsContent.write.announcementReplaceDialog;
          const result = await openConfirmDialog(options);
          if (result.status === 'pending') return;
          if (result.status === 'resolved') {
            if (result.action === 'confirm') await applyNotice();
            return;
          }

          overlay.open(({ isOpen, close }) => (
            <ConfirmDialog
              {...options}
              isOpen={isOpen}
              onClose={close}
              onConfirm={() => {
                close();
                void applyNotice();
              }}
            />
          ));
          return;
        }
      }
      await applyNotice();
    } catch {
      toast({ title: detail.noticeFailedToast, nativeTitle: detail.noticeFailedToast });
    } finally {
      isCheckingNoticeRef.current = false;
    }
  };

  const handleOpenReadReaction = useCallback(() => {
    if (!news) return;
    openOwnerKindergartenNewsReadReactionSheet({
      schoolId,
      newsId: news.id,
    });
  }, [news, schoolId]);

  if (isHomePending || isResolving) {
    return (
      <div data-testid='owner-kindergarten-news-detail-root' className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{detailPageTitle}</Header.Title>
        </Header>
        <DelayedLoadingSpinner isLoading layout='content' />
      </div>
    );
  }

  if (!news) {
    const failedQuery = homeQuery.isError && !ownerHome ? homeQuery : detailQuery.isError ? detailQuery : null;
    return (
      <div data-testid='owner-kindergarten-news-detail-root' className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{detailPageTitle}</Header.Title>
        </Header>
        {failedQuery ? (
          <PageError onRetry={() => void failedQuery.refetch()} isRetrying={failedQuery.isFetching} />
        ) : (
          <main className='flex min-h-0 flex-1 items-center justify-center px-4'>
            <p className='body1-regular text-text-secondary'>{detail.notFound}</p>
          </main>
        )}
      </div>
    );
  }

  return (
    <div data-testid='owner-kindergarten-news-detail-root' className='bg-bg-0 flex h-full flex-col'>
      <Header>
        <Header.LeftSection>
          <Header.BackButton />
        </Header.LeftSection>
        <Header.Title>{detailPageTitle}</Header.Title>
        <Header.RightSection>
          <button type='button' data-demo-blocked className='size-6 shrink-0' aria-label={detail.shareAriaLabel} onClick={() => void handleShareClick()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Figma 공유 아이콘 */}
            <img src='/images/ico_owner_kindergarten_news_share.svg' alt='' width={24} height={24} />
          </button>
          <OwnerKindergartenNewsMoreMenu
            newsId={news.id}
            isAnnouncement={news.isAnnouncement}
            isNoticePending={isNoticePending}
            onNoticeClick={() => void handleNoticeClick()}
            onDelete={handleDelete}
            onEdited={() => {
              void refetchNews();
              toast({ type: 'success', title: ownerKindergartenNewsContent.edit.submitSuccessToast.nativeTitle });
            }}
          />
        </Header.RightSection>
      </Header>

      <main className='flex min-h-0 flex-1 flex-col'>
        <div className='min-h-0 flex-1 overflow-y-auto px-4 py-7'>
          <div className='border-line-200 flex flex-col gap-2 border-b pb-7'>
            <p className='label-semibold text-primitive-neutral-500 tracking-[-0.01em]'>{publishedAtLabel}</p>
            <h1 className='h2-extrabold text-text-primary [overflow-wrap:anywhere]'>{news.title}</h1>
          </div>
          <p className='body1-regular text-text-primary mt-5 whitespace-pre-wrap [overflow-wrap:anywhere]'>{news.body}</p>
          <OwnerKindergartenNewsDetailImageList imageUrls={news.imageUrls} />
        </div>

        <div className='shrink-0'>
          <OwnerKindergartenNewsDetailFooter
            readCount={readers?.readCount ?? news.readCount}
            guardianTotalCount={readers?.totalGuardianCount ?? news.guardianTotalCount}
            onOpenReadReaction={handleOpenReadReaction}
          />
        </div>
      </main>
    </div>
  );
}

export { OwnerKindergartenNewsDetailPage };
