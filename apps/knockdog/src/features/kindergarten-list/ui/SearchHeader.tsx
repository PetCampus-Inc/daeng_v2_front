import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@knockdog/ui/lib';
import { NearbySearchBar } from '@shared/ui/nearby-search-bar';
import { useSearchMachine } from '@features/kindergarten-map';

interface SearchHeaderProps {
  query: string;
  full: boolean;
}

const SearchHeader = ({ query, full }: SearchHeaderProps) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { dispatch } = useSearchMachine();

  return (
    <div className={cn('px-x4 absolute inset-x-0 top-0 z-50 pt-[calc(18px+var(--safe-area-inset-top,0px))]', full && 'bg-bg-0 pb-[7px]')}>
      <NearbySearchBar
        value={query}
        onBack={() => window.history.length > 1 ? router.back() : router.replace('/')}
        onOpen={() => router.push(`/search?${searchParams.toString()}`)}
        onClear={() => dispatch({ type: 'CLEAR_QUERY' })}
      />
    </div>
  );
};

export { SearchHeader };
