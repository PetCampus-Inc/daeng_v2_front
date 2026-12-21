'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ActionButton, Avatar, AvatarFallback, AvatarImage, Checkbox, Icon } from '@knockdog/ui';
import { Header } from '@widgets/Header';
import { useComparisonHistoryQuery } from '@features/compare';
import { findDistanceByRefPoint } from '@features/bookmarked-list';
import { isSelectedIds, s3ToUrl, serializeCategories, type CTag } from '@entities/compare';
import type { BookmarkItem } from '@entities/bookmark';
import { createKindergartenMainQueryOptions, toKindergartenMain } from '@entities/kindergarten';
import { memoQueries } from '@entities/memo';
import { useUserStore } from '@entities/user';
import { useCompareStore } from '@shared/store';
import { openConfirmDialog, useNativeBackHandler, useStackNavigation, type ConfirmDialogOptions } from '@shared/lib/bridge';
import { webViewSyncChannel } from '@shared/lib/sync-webview-query';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { SafeArea } from '@shared/ui/safe-area';
import { toast } from '@shared/ui/toast';
import { isNativeWebView } from '@shared/lib/device';
import { HistoryTab } from './HistoryTab';

const COMPARE_LIMIT = 2;
const SERVICE_FILTERS = [
  { code: 'DAYCARE', label: '데이케어' },
  { code: 'HOTEL', label: '호텔링' },
  { code: 'GROOMING', label: '미용' },
  { code: 'TRAINING', label: '훈련' },
  { code: 'REHABILITATION', label: '재활' },
] as const;
type CompareServiceFilter = (typeof SERVICE_FILTERS)[number]['code'];

interface CompareModeProps {
  bookmarks: BookmarkItem[];
  onCloseClick: () => void;
}

export function CompareMode({ bookmarks, onCloseClick }: CompareModeProps) {
  const { data: historyItems } = useComparisonHistoryQuery();
  const hasComparisonHistory = !!historyItems?.length;
  const { push } = useStackNavigation();
  const [isOpeningResult, startOpenResult] = useTransition();
  const user = useUserStore((state) => state.user);
  const home = user?.addresses?.find((address) => address.type === 'HOME');
  const selectedIds = useCompareStore((state) => state.selectedIds);
  const toggle = useCompareStore((state) => state.toggle);
  const [filters, setFilters] = useState<CompareServiceFilter[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [exitDialog, setExitDialog] = useState<
    (ConfirmDialogOptions & { confirmLabel: string }) | null
  >(null);
  const [hasMore, setHasMore] = useState(false);
  const isLeaving = useRef(false);
  const isConfirmingExit = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { data: memos } = useQuery(memoQueries.list());
  const details = useQueries({
    queries: bookmarks.map(({ id }) => ({
      ...createKindergartenMainQueryOptions(String(id), home?.lng ?? 0, home?.lat ?? 0, user?.userId ?? 'guest'),
      enabled: !!home,
      staleTime: 60_000,
      retry: false,
    })),
  });

  const rows = bookmarks.map((bookmark, index) => {
    const data = details[index]?.data;
    const detail = data && toKindergartenMain({ item: data, bookmark: [bookmark], memo: [] });
    const services = new Set(bookmark.serviceTags ?? bookmark.categories);
    if (bookmark.serviceTags == null && services.has('KINDERGARTEN')) services.add('DAYCARE');
    return { bookmark, detail, services };
  });
  const visibleRows = rows.filter(
    ({ services }) => filters.length === 0 || filters.some((filter) => services.has(filter))
  );
  const selected = [selectedIds.left, selectedIds.right].filter((id): id is string => id != null);
  const hiddenCount = selected.filter((id) => !visibleRows.some(({ bookmark }) => String(bookmark.id) === id)).length;
  const canCompare = selected.length === COMPARE_LIMIT;

  useEffect(() => {
    if (isNativeWebView()) return;
    if (!window.history.state?.compareSelection) {
      window.history.pushState({ compareSelection: true }, '', window.location.href);
    }
    setShowHistory(window.history.state?.compareHistory === 'selection');
  }, []);

  useEffect(() => {
    if (!webViewSyncChannel) return;

    const handleMessage = ({ data }: MessageEvent) => {
      if (data.type === 'SYNC_COMPARE_STORE' && isSelectedIds(data.payload)) {
        useCompareStore.setState({ selectedIds: data.payload });
      }
    };

    webViewSyncChannel.addEventListener('message', handleMessage);
    return () => webViewSyncChannel?.removeEventListener('message', handleMessage);
  }, []);

  const updateFade = () => {
    const list = listRef.current;
    setHasMore(!!list && list.scrollHeight - list.scrollTop - list.clientHeight > 1);
  };

  useEffect(() => {
    const list = listRef.current;
    const content = contentRef.current;
    if (!list || !content) return;

    const observer = new ResizeObserver(updateFade);
    observer.observe(list);
    observer.observe(content);
    updateFade();
    return () => observer.disconnect();
  }, [showHistory]);

  const leave = () => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    if (!isNativeWebView() && window.history.state?.compareSelection) {
      window.addEventListener('popstate', onCloseClick, { once: true });
      window.history.back();
      return;
    }
    onCloseClick();
  };

  const handleCloseHistory = () => {
    if (!isNativeWebView() && window.history.state?.compareHistory === 'selection') window.history.back();
    else setShowHistory(false);
  };

  const handleConfirmExit = async () => {
    if (isConfirmingExit.current || isLeaving.current) return;
    isConfirmingExit.current = true;
    try {
      const dialog = {
        title: '유치원 선택을 그만할까요?',
        description: '지금 나가면 선택한 유치원은 초기화돼요.',
        cancelLabel: '닫기',
        confirmLabel: '나가기',
      };
      const result = await openConfirmDialog(dialog);
      if (result.status === 'unavailable') setExitDialog(dialog);
      else if (result.status === 'resolved' && result.action === 'confirm') leave();
    } finally {
      isConfirmingExit.current = false;
    }
  };

  const handleClose = () => {
    if (exitDialog) setExitDialog(null);
    else if (showHistory) handleCloseHistory();
    else if (selected.length) void handleConfirmExit();
    else leave();
  };

  useNativeBackHandler(handleClose);

  useEffect(() => {
    if (isNativeWebView()) return;

    const handlePopState = () => {
      if (isLeaving.current) return;
      if (window.history.state?.compareSelection) {
        setShowHistory(window.history.state?.compareHistory === 'selection');
        return;
      }
      if (selected.length > 0) {
        window.history.pushState({ compareSelection: true }, '', window.location.href);
      }
      handleClose();
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  });

  const handleFilterClick = (code: CompareServiceFilter) => {
    setFilters((current) =>
      current.includes(code) ? current.filter((filter) => filter !== code) : [...current, code]
    );
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  return (
    <SafeArea edges={['top', 'bottom']} className='fixed inset-0 z-[110] mx-auto flex max-w-120 flex-col bg-white'>
      {showHistory ? (
        <HistoryTab onBack={handleCloseHistory} />
      ) : (
        <>
          <Header
            className='shrink-0'
            innerClassName='gap-2 [&:has([data-header-back]):has([data-header-title])]:gap-x-1'
          >
            <Header.LeftSection>
              <Header.CloseButton onClick={handleClose} />
            </Header.LeftSection>
            <Header.Title>비교하기</Header.Title>
            {hasComparisonHistory && (
              <Header.RightSection>
                <button
                  type='button'
                  className='label-semibold text-text-tertiary'
                  onClick={() => {
                    if (!isNativeWebView()) {
                      window.history.pushState({ compareSelection: true, compareHistory: 'selection' }, '');
                    }
                    setShowHistory(true);
                  }}
                >
                  비교기록
                </button>
              </Header.RightSection>
            )}
          </Header>
          <div className='shrink-0 px-4 pt-8 pb-8'>
            <h1 className='h2-semibold text-text-primary'>비교할 유치원을 선택해 주세요</h1>
            <p className='body2-regular text-text-tertiary mt-2'>
              2곳의 유치원을 선택해 이용 요금, 거리,
              <br />
              서비스 등을 비교해 보세요.
            </p>
            <div className='mt-4 flex flex-wrap gap-1' aria-label='서비스 필터'>
              {SERVICE_FILTERS.map(({ code, label }) => {
                const pressed = filters.includes(code);
                return (
                  <button
                    key={code}
                    type='button'
                    aria-pressed={pressed}
                    className='label-medium border-line-200 text-text-secondary aria-pressed:border-line-accent aria-pressed:bg-primitive-orange-50 aria-pressed:text-text-accent rounded-full border px-3 py-2'
                    onClick={() => handleFilterClick(code)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className='relative min-h-0 flex-1'>
            <div ref={listRef} onScroll={updateFade} className='h-full overflow-y-auto overscroll-contain px-4'>
              <div ref={contentRef} className='flex min-h-full flex-col'>
                {visibleRows.map(({ bookmark, detail }) => {
                  const id = String(bookmark.id);
                  const checked = selected.includes(id);
                  const memo = memos?.memos.find(({ shopId }) => String(shopId) === id)?.content;
                  const distance = findDistanceByRefPoint(bookmark.distances ?? [], 'HOME')?.distance;
                  const category = detail?.ctg || serializeCategories(bookmark.categories as CTag[], '·');
                  return (
                    <Checkbox
                      key={id}
                      size='sm'
                      checked={checked}
                      disabled={canCompare && !checked}
                      onCheckedChange={() => toggle(id)}
                      className='border-line-100 relative flex cursor-pointer flex-col items-stretch gap-3 border-b py-4 data-disabled:cursor-default [&>[data-slot=checkbox-indicator]]:absolute [&>[data-slot=checkbox-indicator]]:top-4 [&>[data-slot=checkbox-indicator]]:right-0 [&>[data-slot=checkbox-indicator]]:size-[22px] [&[data-disabled]>[data-slot=checkbox-indicator]]:bg-white [&[data-disabled]>[data-slot=checkbox-indicator]>svg]:invisible'
                    >
                      <div className='flex min-w-0 items-start gap-3 pr-8'>
                        <Avatar className='size-20 shrink-0 rounded-xl'>
                          <AvatarImage src={s3ToUrl(bookmark.thumbnailS3Key)} alt='' className='object-cover' />
                          <AvatarFallback>
                            <Icon icon='Kindergarten' className='text-fill-secondary-400 size-8' />
                          </AvatarFallback>
                        </Avatar>
                        <div className='flex min-w-0 flex-1 flex-col gap-1'>
                          <div className='flex items-center gap-1'>
                            <span className='body1-bold text-text-primary truncate'>{bookmark.name}</span>
                            {detail?.verified && (
                              <Icon icon='Verified' aria-label='똑독 인증' className='size-5 shrink-0' />
                            )}
                          </div>
                          <p className='body2-regular text-text-secondary truncate'>{category}</p>
                          <p className='body2-regular text-text-secondary flex items-center gap-1'>
                            {detail?.rating != null && (
                              <span className='text-text-accent' aria-hidden>
                                ★
                              </span>
                            )}
                            {detail?.rating != null
                              ? `${detail.rating.toFixed(1)} (${detail.reviewCount ?? bookmark.reviewCount})`
                              : `리뷰 ${bookmark.reviewCount}개`}
                            {distance && ` · ${distance}`}
                          </p>
                        </div>
                      </div>
                      {memo && (
                        <div className='bg-fill-secondary-50 text-text-secondary caption1-regular rounded-lg px-2 py-1.5'>
                          <p className='line-clamp-2 break-words'>{memo}</p>
                        </div>
                      )}
                    </Checkbox>
                  );
                })}
                {visibleRows.length === 0 && (
                  <div
                    className='text-text-secondary flex flex-1 flex-col items-center justify-center gap-1 py-6 text-center'
                    role='status'
                  >
                    <p className='h2-extrabold text-text-primary'>조건에 맞는 유치원이 없어요</p>
                    <p className='body1-regular text-text-tertiary'>필터 설정을 변경해보세요.</p>
                  </div>
                )}
              </div>
            </div>
            {hasMore && (
              <div className='pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-b from-white/0 to-white' />
            )}
          </div>

          <div className='shrink-0 px-4 pt-6 pb-4'>
            {hiddenCount > 0 && (
              <p className='caption1-regular text-text-secondary mb-3 text-center' aria-live='polite'>
                현재 필터에 해당하지 않는 {hiddenCount}곳도 함께 비교해요.
              </p>
            )}
            <ActionButton
              size='large'
              disabled={!canCompare || isOpeningResult}
              onClick={() => {
                if (!canCompare || isOpeningResult) return;
                startOpenResult(async () => {
                  try {
                    await push({ pathname: '/compare-complete', query: { ids: selected.join(','), fromSelection: '1' } });
                  } catch {
                    toast('비교 결과 화면을 열지 못했어요. 다시 시도해 주세요');
                  }
                });
              }}
            >
              <span className='body1-bold'>
                비교하기 ({selected.length}/{COMPARE_LIMIT})
              </span>
            </ActionButton>
          </div>
        </>
      )}
      {isOpeningResult && (
        <LoadingSpinner layout='inline' className='absolute inset-0 z-20 bg-white' />
      )}
      {exitDialog && (
        <ConfirmDialog
          {...exitDialog}
          isOpen
          onClose={() => setExitDialog(null)}
          onConfirm={leave}
        />
      )}
    </SafeArea>
  );
}
