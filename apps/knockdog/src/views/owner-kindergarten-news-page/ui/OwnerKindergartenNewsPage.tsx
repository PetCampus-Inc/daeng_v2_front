'use client';

import { useCallback, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryState } from 'nuqs';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { useOwnerKindergartenNewsSearch } from '@views/owner-kindergarten-news-page/model/useOwnerKindergartenNewsSearch';
import { useOwnerKindergartenNews } from '@views/owner-kindergarten-news-page/model/useOwnerKindergartenNews';
import { showOwnerKindergartenNewsDeleteSuccessToast } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsDeleteDialog';
import { OwnerKindergartenNewsWriteButton } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsWriteButton';
import { OwnerKindergartenNewsEmptyState } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsEmptyState';
import { OwnerKindergartenNewsList } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsList';
import { route } from '@shared/constants/route';
import { useNativeBackHandler, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { KindergartenNewsSearchEmptyResult } from '@shared/ui/kindergarten-news-search-empty-result';
import { KindergartenNewsSearchResultItem } from '@shared/ui/kindergarten-news-search-result-item';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { PageError } from '@shared/ui/page-error';
import { PullToRefresh } from '@shared/ui/pull-to-refresh';
import { Header } from '@widgets/Header';

const SEARCH_MAX_LENGTH = 30;

/**
 * 원장 유치원 소식 페이지
 * - GET /schools/{schoolId}/news (공지 최상단 + 신규순, cursor 무한스크롤)
 * - 헤더/시스템 뒤로가기 → 원장 홈 탭
 *
 * useHistoryBackTrap 미사용: Strict Mode remount 시 trap pop이
 * navigateToTab('/owner')를 즉시 호출해 진입 직후 홈으로 튕김.
 */
function OwnerKindergartenNewsPageContent() {
  const { search } = ownerKindergartenNewsContent;
  const [urlQuery, setQuery] = useQueryState('q', { defaultValue: '' });
  const query = urlQuery.slice(0, SEARCH_MAX_LENGTH);
  const searchQuery = useOwnerKindergartenNewsSearch(query);
  const { results, hasQuery, hasResults, isSearching } = searchQuery;
  const { navigateToTab } = useTabNavigation();
  const { push, getParams } = useStackNavigation();
  const txId = useSearchParams().get('_txId');
  const consumedTxIdRef = useRef<string | null>(null);
  const {
    items,
    hasNews,
    hasNextPage,
    isFetchingNextPage,
    isPending,
    isFetching,
    isError,
    isHomeError,
    fetchNextPage,
    refresh,
    refetch,
  } = useOwnerKindergartenNews();

  useEffect(() => {
    if (!txId || consumedTxIdRef.current === txId) return;
    consumedTxIdRef.current = txId;

    if (getParams<{ newsDeleted?: boolean }>()?.newsDeleted === true) {
      showOwnerKindergartenNewsDeleteSuccessToast();
    }
  }, [txId, getParams]);

  const handleBack = useCallback(() => {
    void navigateToTab('/owner');
  }, [navigateToTab]);

  useNativeBackHandler(handleBack);

  return (
    <div data-testid='owner-kindergarten-news-root' className='bg-bg-0 flex h-full flex-col'>
      <div className='bg-bg-0'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={handleBack} />
          </Header.LeftSection>
          <Header.Title>{ownerKindergartenNewsContent.pageTitle}</Header.Title>
        </Header>
      </div>

      {(hasNews || hasQuery) && !isHomeError ? (
        <div data-demo-blocked className='border-line-100 border-t px-4 py-5'>
          <Header.SearchField
            variant='outlined'
            autoFocus={false}
            value={query}
            maxLength={SEARCH_MAX_LENGTH}
            onChange={(value) => void setQuery(value.slice(0, SEARCH_MAX_LENGTH) || null)}
            placeholder={search.placeholder}
          />
        </div>
      ) : null}
      <main className='relative flex min-h-0 flex-1 flex-col'>
        {isPending && !hasQuery ? (
          <DelayedLoadingSpinner isLoading layout='content' />
        ) : isHomeError || (!hasQuery && isError) ? (
          <PageError layout='inline' onRetry={() => void refetch()} isRetrying={isFetching} />
        ) : hasQuery ? (
          <div className='flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain'>
            {searchQuery.isError && !hasResults ? (
              <PageError
                onRetry={() => void searchQuery.refetch()}
                isRetrying={searchQuery.isFetching}
              />
            ) : isSearching && !hasResults ? (
              <DelayedLoadingSpinner isLoading layout='content' />
            ) : hasResults ? (
              <div className='pb-[68px]'>
                {results.map((item) => (
                  <KindergartenNewsSearchResultItem
                    key={item.id}
                    publishedAtLabel={item.publishedAtLabel}
                    title={item.title}
                    body={item.body}
                    thumbnailUrl={item.thumbnailUrl}
                    highlightQuery={query}
                    onClick={() => void push({ pathname: route.owner.news.detail.root.replace('[id]', item.id) })}
                  />
                ))}
                {searchQuery.isFetchNextPageError && (
                  <button
                    type='button'
                    className='body2-semibold text-text-accent block w-full py-4'
                    onClick={() => void searchQuery.fetchNextPage()}
                  >
                    다시 시도하기
                  </button>
                )}
              </div>
            ) : (
              <KindergartenNewsSearchEmptyResult {...search.emptyResult} />
            )}
          </div>
        ) : hasNews ? (
          <PullToRefresh onRefresh={refresh}>
            <OwnerKindergartenNewsList
              items={items}
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              fetchNextPage={fetchNextPage}
            />
          </PullToRefresh>
        ) : (
          <OwnerKindergartenNewsEmptyState />
        )}
        {!isPending && !isError ? <OwnerKindergartenNewsWriteButton /> : null}
      </main>
    </div>
  );
}

function OwnerKindergartenNewsPage() {
  return (
    <Suspense fallback={null}>
      <OwnerKindergartenNewsPageContent />
    </Suspense>
  );
}

export { OwnerKindergartenNewsPage };
