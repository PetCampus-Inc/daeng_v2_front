import { useState, type RefObject } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ActionButton, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { AutoCompleteList, RecentlyKeywordList, searchQueryOptions } from '@features/search';
import { DEFAULT_MAP_CENTER } from '@features/kindergarten-map';
import { bookmarkQueries } from '@entities/bookmark';
import type { RegionSuggestion, FilterItemSuggestion, AutocompletePlace, RecentSearchKeyword } from '@entities/kindergarten';
import { memoQueries } from '@entities/memo';
import { useBasePoint, useUserStore, type UserAddress } from '@entities/user';
import { route } from '@shared/constants/route';
import { useHideNativeTabBar, useStackNavigation } from '@shared/lib/bridge';
import { useSearchHistory } from '@shared/store';
import { NearbySearchBar } from '@shared/ui/nearby-search-bar';
import { tokenUtils } from '@shared/utils';

const SearchPage = ({ inputRef }: { inputRef?: RefObject<HTMLInputElement | null> }) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { push } = useStackNavigation();
  useHideNativeTabBar(true);
  const [localQuery, setLocalQuery] = useState(() => searchParams.get('query') ?? '');
  const query = localQuery.trim();
  const { coord } = useBasePoint();
  const user = useUserStore((state) => state.user);
  const isLoggedIn = !!user || tokenUtils.hasAccessToken();
  const { data, isPlaceholderData } = useQuery(searchQueryOptions.autocomplete({ query, coord: coord ?? DEFAULT_MAP_CENTER }));
  const hasSuggestions = !!query && !isPlaceholderData && !!(data?.suggestion.length || data?.place.length);
  const { data: bookmarks = [] } = useQuery({ ...bookmarkQueries.list(), enabled: isLoggedIn && !!query });
  const { data: memos } = useQuery({ ...memoQueries.list(), enabled: isLoggedIn && !!query });
  const { addRecentSearchKeyword } = useSearchHistory();
  const home = user?.addresses?.find(({ type }) => type === 'HOME');
  const other = user?.addresses?.find(({ type }) => type === 'OTHER');

  const handleSearch = (keyword: RecentSearchKeyword) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('searchResult', '1');
    params.set('bottomSheetSnapIndex', '1');
    params.delete('bounds');
    params.delete('searchLock');
    params.delete('searchCenter');
    params.delete('searchedLevel');
    params.delete('saved');
    params.set('scope', 'global');

    if (keyword.type === 'FILTER_ITEM') {
      const filters = new Set(params.get('filters')?.split(',').filter(Boolean));
      filters.add(keyword.code);
      params.set('filters', Array.from(filters).join(','));
    } else {
      params.set('query', keyword.label);
      if (keyword.type === 'REGION') {
        params.set('region', keyword.code);
        params.set('center', `${keyword.coord.lat},${keyword.coord.lng}`);
        params.set('searchCenter', `${keyword.coord.lat},${keyword.coord.lng}`);
        params.set('zoom', String(keyword.zoom));
      } else {
        params.delete('region');
        params.delete('zoom');
      }
    }

    addRecentSearchKeyword(keyword);
    router.replace(`/?${params.toString()}`);
  };

  const handleSuggestionClick = (suggestion: RegionSuggestion | FilterItemSuggestion) => {
    handleSearch(suggestion);
  };

  const handlePlaceClick = (place: AutocompletePlace) => {
    addRecentSearchKeyword({ type: 'USER_QUERY', label: place.title });
    void push({ pathname: `/kindergarten/${place.id}`, params: { entrySource: 'search' } });
  };

  const handleEditPlaces = () => {
    void push({ pathname: isLoggedIn ? route.mypage.profile.location.root : route.auth.login.root });
  };

  const handleAddressClick = (address?: UserAddress) => {
    if (!address) {
      handleEditPlaces();
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ['query', 'region', 'bounds', 'searchCenter', 'searchedLevel', 'searchLock', 'filters', 'saved']) {
      params.delete(key);
    }
    const center = `${address.lat},${address.lng}`;
    params.set('scope', 'nearby');
    params.set('center', center);
    params.set('refPoint', center);
    params.set('zoom', '15');
    params.set('bottomSheetSnapIndex', '1');
    params.set('searchResult', '1');
    router.replace(`/?${params.toString()}`);
  };

  return (
    <div className='bg-bg-0 flex h-dvh flex-col pt-(--safe-area-inset-top,0px)'>
      <div className='px-x4 shrink-0 pt-[18px]'>
        <NearbySearchBar
          inputRef={inputRef}
          value={localQuery}
          onBack={() => window.history.length > 1 ? router.back() : router.replace('/')}
          onClear={() => setLocalQuery('')}
          onChange={setLocalQuery}
          onSubmit={() => query && handleSearch({ type: 'USER_QUERY', label: query })}
        />
        {!hasSuggestions && <div className='border-line-100 flex min-h-[53px] items-center justify-between gap-x2 border-b pr-1 pl-2'>
          <div className='body1-regular flex min-w-0 items-center gap-x2'>
            <button type='button' onClick={() => handleAddressClick(home)} className={cn('flex shrink-0 items-center gap-x1', home ? 'text-text-secondary' : 'text-text-caption')}>
              <Icon icon='Home' className='size-[18px]' />집
            </button>
            <span aria-hidden='true' className='bg-line-200 h-3.5 w-px shrink-0' />
            <button type='button' onClick={() => handleAddressClick(other)} className={cn('flex min-w-0 items-center gap-x1', other ? 'text-text-secondary' : 'text-text-caption')}>
              <Image src='/images/search-company.svg' alt='' width={18} height={18} className='shrink-0' unoptimized />
              <span className='truncate'>{other?.alias || '회사'}</span>
            </button>
          </div>
          <ActionButton size='small' variant='secondaryLine' className='radius-full border-line-400 caption1-medium h-7 min-w-[49px] shrink-0 px-2' onClick={handleEditPlaces}>
            편집
          </ActionButton>
        </div>}
      </div>
      <main className='min-h-0 flex-1 overflow-y-auto' aria-label='검색 후보 및 기록'>
        {query ? (
          data && !isPlaceholderData && (
            <AutoCompleteList
              data={data}
              query={query}
              bookmarkedIds={bookmarks.map((bookmark) => String(bookmark.id))}
              memoedIds={memos?.memos.map((memo) => String(memo.shopId)) ?? []}
              showDistance={!!coord}
              onSuggestionClick={handleSuggestionClick}
              onPlaceClick={handlePlaceClick}
            />
          )
        ) : (
          <RecentlyKeywordList onSearch={handleSearch} />
        )}
      </main>
    </div>
  );
};

export { SearchPage };
