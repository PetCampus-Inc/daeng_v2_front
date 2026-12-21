'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { IconButton } from '@knockdog/ui';
import { useQuery } from '@tanstack/react-query';
import { Header } from '@widgets/Header';
import { SaveTabs } from '@widgets/save-tabs';
import { useBookmarkFilter } from '@features/bookmarked-list';
import { bookmarkQueries } from '@entities/bookmark/api/bookmarkQueries';
import { SafeArea } from '@shared/ui/safe-area';
import { useRequireAuth } from '@shared/ui/private-access/model/useRequireAuth';
import { useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { useDebounced } from '@shared/lib';

export function SaveMainPage({
  compareRequested = false,
  compareOnly = false,
}: {
  compareRequested?: boolean;
  compareOnly?: boolean;
}) {
  const router = useRouter();
  const { back } = useStackNavigation();
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [localQuery, setLocalQuery] = useState('');

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const { navigateToTab } = useTabNavigation();

  const debouncedSearchQuery = useDebounced(localQuery, 300);

  const handleAuthError = useCallback(
    async (error: Error) => {
      await navigateToTab('/');
    },
    [navigateToTab]
  );

  const hasAuth = useRequireAuth(handleAuthError);

  useEffect(() => {
    setIsMounted(true);
    setIsLoggedIn(hasAuth);
  }, [hasAuth]);

  const {
    data: bookmarks = [],
    isPending,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    ...bookmarkQueries.list(hasAuth),
    enabled: hasAuth,
  });

  const { filteredBookmarks, refPoint, setRefPoint, showMemoOnly, toggleShowMemoOnly } = useBookmarkFilter({
    bookmarks,
    searchQuery: debouncedSearchQuery,
  });

  const handleSearch = () => {
    setIsSearchMode(true);
  };

  const handleCloseSearch = () => {
    setIsSearchMode(false);
    setLocalQuery('');
  };

  return (
    <SafeArea edges={compareOnly ? [] : ['top']} className={compareOnly ? 'flex min-h-0 flex-1 flex-col' : 'flex h-dvh flex-col'}>
      {compareOnly ? (
        <Header>
          <Header.LeftSection>
            <Header.CloseButton aria-label='비교하기 닫기' onClick={() => void back()} />
          </Header.LeftSection>
          <Header.Title>비교하기</Header.Title>
        </Header>
      ) : isSearchMode ? (
        <Header>
          <Header.SearchField value={localQuery} onChange={setLocalQuery} />

          <Header.RightSection>
            <Header.CloseButton onClick={handleCloseSearch} />
          </Header.RightSection>
        </Header>
      ) : (
        <Header>
          <Header.Title>보관함</Header.Title>
          {isMounted && isLoggedIn && (
            <Header.RightSection>
              <IconButton icon='Search' onClick={handleSearch} />
            </Header.RightSection>
          )}
        </Header>
      )}

      <div className='web:pb-(--bottom-bar-height) webview:pb-0 min-h-0 flex-1'>
        {isMounted && isLoggedIn && (
          <SaveTabs
            bookmarks={filteredBookmarks}
            comparisonBookmarks={bookmarks}
            compareRequested={compareRequested || compareOnly}
            compareOnly={compareOnly}
            onExitRequestedCompare={() => {
              if (compareOnly) void back();
              else router.back();
            }}
            isLoading={isPending}
            hasBookmarkError={isError}
            isRetryingBookmarks={isFetching}
            onRetryBookmarks={() => void refetch()}
            searchQuery={debouncedSearchQuery}
            filterState={{ refPoint, showMemoOnly, onChangeRefPoint: setRefPoint, onMemoToggle: toggleShowMemoOnly }}
            onBookmarksRefetch={async () => {
              await refetch({ throwOnError: true });
            }}
          />
        )}
      </div>
    </SafeArea>
  );
}
