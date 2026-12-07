'use client';

import { ActionButton, Tabs, TabsList, TabsTrigger, TabsContent } from '@knockdog/ui';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { overlay } from 'overlay-kit';

import { HistoryTab } from './HistoryTab';
import { CompareMode } from './CompareMode';
import { ListMode } from './ListMode';
import type { FilterState } from '@features/bookmarked-list';
import type { BookmarkItem } from '@entities/bookmark';
import { useCompareStore, useWebBottomNavStore } from '@shared/store';
import { useUserStore, useAddUserAddressMutation, USER_ADDRESS_TYPE, type UserAddress } from '@entities/user';
import { openConfirmDialog, useHideNativeTabBar, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { route } from '@shared/constants/route';
import { toast } from '@shared/ui/toast';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { isNativeWebView } from '@shared/lib/device';
import { SafeArea } from '@shared/ui/safe-area';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { PageError } from '@shared/ui/page-error';

/** 비교 모드에 들어가려는데 등록된 집이 없을 때 띄우는 확인창 문구. 앱 확인창과 웹 확인창이 같이 쓴다. */
const NO_HOME_ADDRESS_DIALOG = {
  title: '등록된 장소가 없어요',
  description: '장소를 등록하면\n유치원과의 거리를 비교할 수 있어요.',
  cancelLabel: '나중에 하기',
  confirmLabel: '등록하기',
};

interface SaveTabsProps {
  bookmarks: BookmarkItem[];
  comparisonBookmarks: BookmarkItem[];
  isLoading: boolean;
  hasBookmarkError?: boolean;
  isRetryingBookmarks: boolean;
  onRetryBookmarks: () => void;
  searchQuery?: string;
  filterState: FilterState;
  onBookmarksRefetch: () => Promise<void>;
  compareRequested?: boolean;
  compareOnly?: boolean;
  onExitRequestedCompare?: () => void;
}

function SaveTabs({
  bookmarks,
  comparisonBookmarks,
  isLoading,
  hasBookmarkError,
  isRetryingBookmarks,
  onRetryBookmarks,
  searchQuery = '',
  filterState,
  onBookmarksRefetch,
  compareRequested,
  compareOnly,
  onExitRequestedCompare,
}: SaveTabsProps) {
  const { navigateToTab } = useTabNavigation();
  const historyRequested = useSearchParams().get('history') === '1';
  const reset = useCompareStore((state) => state.reset);
  const user = useUserStore((state) => state.user);
  const hasHomeAddress = user?.addresses?.some((addr) => addr.type === USER_ADDRESS_TYPE.HOME);
  const { pushForResult } = useStackNavigation();
  const addAddressMutation = useAddUserAddressMutation();

  const [isCompareMode, setIsCompareMode] = useState(false);
  const [isPreparingCompare, setIsPreparingCompare] = useState(!!compareOnly);
  const [activeTab, setActiveTab] = useState('KINDERGARTEN');
  const hasHandledCompareRequest = useRef(false);
  const isSaveOverlayOpen = historyRequested || isCompareMode || activeTab === 'HISTORY';
  const setSaveOverlayOpen = useWebBottomNavStore((state) => state.setSaveOverlayOpen);
  useHideNativeTabBar(isSaveOverlayOpen);

  useEffect(() => {
    setSaveOverlayOpen(isSaveOverlayOpen);
    return () => setSaveOverlayOpen(false);
  }, [isSaveOverlayOpen, setSaveOverlayOpen]);

  const proceedToCompareMode = async () => {
    setIsPreparingCompare(true);
    try {
      await onBookmarksRefetch(); // 비교 모드 진입 시 북마크 목록 갱신
      reset();
      setIsCompareMode(true);
    } catch {
      // 에러 발생 시 비교 모드 진입 취소
    } finally {
      setIsPreparingCompare(false);
    }
  };

  const registerHomeAddressAndCompare = async () => {
    let result: Omit<UserAddress, 'id'> | undefined;
    try {
      result = await pushForResult<Omit<UserAddress, 'id'>>(
        { pathname: route.register.location.add.root, query: { type: USER_ADDRESS_TYPE.HOME } },
        600_000
      );
    } catch {
      // 등록 화면에서 저장하지 않고 뒤로 나간 경우. 에러가 아니므로 조용히 무시한다.
      return;
    }
    if (!result) return;

    try {
      await addAddressMutation.mutateAsync({ ...result, id: '0', type: USER_ADDRESS_TYPE.HOME });
      await proceedToCompareMode();
    } catch (error) {
      console.error('장소 등록 실패:', error);
      toast({
        title: '일시적 오류로 요청을 완료하지 못했어요',
        nativeTitle: '일시적 오류로 요청을 완료하지 못했어요',
      });
    }
  };

  const openWebNoHomeAddressDialog = () =>
    overlay.open(({ isOpen, close }) => (
      <ConfirmDialog
        {...NO_HOME_ADDRESS_DIALOG}
        isOpen={isOpen}
        onClose={close}
        onConfirm={async () => {
          close();
          await registerHomeAddressAndCompare();
        }}
      />
    ));

  const handleOpenNoHomeAddressDialog = async () => {
    const result = await openConfirmDialog(NO_HOME_ADDRESS_DIALOG);

    if (result.status === 'pending') return;

    if (result.status === 'resolved') {
      if (result.action === 'confirm') void registerHomeAddressAndCompare();
      return;
    }

    openWebNoHomeAddressDialog();
  };

  const handleEnterCompareMode = async () => {
    if (!hasHomeAddress) {
      setIsPreparingCompare(false);
      void handleOpenNoHomeAddressDialog();
      return;
    }

    await proceedToCompareMode();
  };

  const handleExitCompareMode = () => {
    reset();
    setIsCompareMode(false);
    if (compareRequested) onExitRequestedCompare?.();
  };

  useEffect(() => {
    if (isNativeWebView() || !window.history.state?.compareSelection) return;
    hasHandledCompareRequest.current = true;
    setIsCompareMode(true);
  }, []);

  useEffect(() => {
    if (isNativeWebView()) return;

    const restoreHistoryTab = () => {
      setActiveTab(window.history.state?.compareHistory === 'save' ? 'HISTORY' : 'KINDERGARTEN');
    };
    restoreHistoryTab();
    window.addEventListener('popstate', restoreHistoryTab);
    return () => window.removeEventListener('popstate', restoreHistoryTab);
  }, []);

  useEffect(() => {
    if (
      historyRequested ||
      !compareRequested ||
      isLoading ||
      hasBookmarkError ||
      comparisonBookmarks.length < 2 ||
      hasHandledCompareRequest.current
    ) return;
    hasHandledCompareRequest.current = true;
    void handleEnterCompareMode();
  }, [comparisonBookmarks.length, compareRequested, handleEnterCompareMode, hasBookmarkError, historyRequested, isLoading]);

  const bookmarkCount = bookmarks.length ?? 0;

  if (isCompareMode && !historyRequested) {
    return <CompareMode bookmarks={comparisonBookmarks} onCloseClick={handleExitCompareMode} />;
  }

  if (compareOnly) {
    const hasEnoughBookmarks = comparisonBookmarks.length >= 2;
    if (isLoading || addAddressMutation.isPending || (hasEnoughBookmarks && isPreparingCompare && !hasBookmarkError)) {
      return <DelayedLoadingSpinner isLoading layout='content' />;
    }
    if (hasBookmarkError || addAddressMutation.isError) return <PageError layout='inline' />;

    return (
      <div className='flex h-full flex-col items-center justify-center gap-3 px-4 text-center'>
        <p className='body2-regular text-text-secondary'>
          {!hasEnoughBookmarks
            ? '비교하려면 유치원을 2곳 이상 저장해 주세요.'
            : '집 주소를 등록하면 유치원을 비교할 수 있어요.'}
        </p>
        {hasEnoughBookmarks && (
          <ActionButton size='small' onClick={() => void handleEnterCompareMode()}>
            다시 시도
          </ActionButton>
        )}
        <ActionButton size='small' variant='secondaryLine' onClick={handleExitCompareMode}>
          닫기
        </ActionButton>
      </div>
    );
  }

  if (historyRequested || activeTab === 'HISTORY') {
    return (
      <SafeArea edges={['top', 'bottom']} className='fixed inset-0 z-[110] mx-auto flex max-w-120 flex-col bg-white'>
        <HistoryTab
          searchQuery={historyRequested ? '' : searchQuery}
          onBack={() => {
            if (historyRequested) {
              setIsCompareMode(false);
              setActiveTab('KINDERGARTEN');
              void navigateToTab('/', { saved: 'true' });
              return;
            }
            if (!isNativeWebView() && window.history.state?.compareHistory === 'save') window.history.back();
            else setActiveTab('KINDERGARTEN');
          }}
        />
      </SafeArea>
    );
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        if (value === 'HISTORY' && !isNativeWebView()) window.history.pushState({ compareHistory: 'save' }, '');
        setActiveTab(value);
      }}
      className='flex h-full flex-col'
    >
      <TabsList scrollable className='sticky top-0 z-101 bg-white'>
        <TabsTrigger value='KINDERGARTEN'>관심 유치원 ({bookmarkCount})</TabsTrigger>
        <TabsTrigger value='HISTORY'>비교 기록</TabsTrigger>
      </TabsList>
      {/* 관심 유치원 리스트 탭 */}
      <TabsContent value='KINDERGARTEN' className='flex min-h-0 flex-1 flex-col'>
        {hasBookmarkError ? (
          <PageError layout='inline' isRetrying={isRetryingBookmarks} onRetry={onRetryBookmarks} />
        ) : (
          <ListMode
            bookmarks={bookmarks}
            filterState={filterState}
            searchQuery={searchQuery}
            isLoading={isLoading}
            onCompareClick={handleEnterCompareMode}
          />
        )}
      </TabsContent>
    </Tabs>
  );
}

export { SaveTabs };
