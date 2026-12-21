'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { cn } from '@knockdog/ui/lib';
import KindergartenMainPage from '@views/kindergarten-main-page';
import { useWebBottomNavStore } from '@shared/store';

/** 지도 홈 컨테이너: 하단 내비가 숨겨진 동안(검색 결과·유치원 바텀시트)에는 safe area 만큼만 비운다 */
const HomeContent = () => {
  const params = useSearchParams();
  const isMapDetailSheetOpen = useWebBottomNavStore((state) => state.isMapDetailSheetOpen);
  const isSearchResult = params.get('saved') !== 'true' && (params.get('searchResult') === '1' || !!params.get('query'));
  const isBottomNavHidden = isSearchResult || isMapDetailSheetOpen;

  return (
    <div id='main' className={cn('webview:mb-0 relative h-full w-full', isBottomNavHidden ? 'web:mb-(--bottom-nav-inset)' : 'web:mb-(--bottom-bar-height)')}>
      <KindergartenMainPage />
    </div>
  );
};

export default function Home() {
  return (
    <Suspense>
      <HomeContent />
    </Suspense>
  );
}
