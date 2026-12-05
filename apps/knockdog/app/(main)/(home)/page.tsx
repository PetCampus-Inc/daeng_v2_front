'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { cn } from '@knockdog/ui/lib';
import KindergartenMainPage from '@views/kindergarten-main-page';

const HomeContent = () => {
  const params = useSearchParams();
  const isSearchResult = params.get('saved') !== 'true' && (params.get('searchResult') === '1' || !!params.get('query'));

  return (
    <div id='main' className={cn('webview:mb-0 relative h-full w-full', isSearchResult ? 'web:mb-(--bottom-nav-inset)' : 'web:mb-(--bottom-bar-height)')}>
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
