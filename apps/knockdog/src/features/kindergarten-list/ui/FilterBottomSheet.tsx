import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ActionButton } from '@knockdog/ui';
import type { FilterOption } from '@entities/kindergarten';
import { waitForOverlayHistoryPop } from '@shared/lib/overlay-history';
import { useWebBottomNavStore } from '@shared/store';
import type { KindergartenSearchCriteria } from '@entities/kindergarten/lib/serialize';
import { BottomSheet } from '@shared/ui/bottom-sheet';

import { filterQueries } from '../api/filterQueries';
import { useLocalSearchFilter } from '../model/useLocalSearchFilter';
import { FilterList } from './FilterList';

interface FilterBottomSheetProps {
  isOpen: boolean;
  close: () => void;
  getCriteria: (filters: FilterOption[]) => Omit<KindergartenSearchCriteria, 'filters'>;
  initialFilters: FilterOption[];
  onApply: (filters: FilterOption[]) => void;
}

const FilterBottomSheet = ({
  isOpen, close, getCriteria, initialFilters, onApply,
}: FilterBottomSheetProps) => {
  const setFilterBottomSheetOpen = useWebBottomNavStore((state) => state.setFilterBottomSheetOpen);
  const {
    localFilters,
    isLocalFilterSelected,
    onToggleLocalFilter,
    onClearLocalFilters,
    applyFilters,
  } = useLocalSearchFilter({ initialFilters, onApply });

  useEffect(() => {
    setFilterBottomSheetOpen(isOpen);
    return () => setFilterBottomSheetOpen(false);
  }, [isOpen, setFilterBottomSheetOpen]);

  const { data: resultCount, isError, isFetching } = useQuery({
    ...filterQueries.resultCount({ ...getCriteria(localFilters), filters: localFilters }, isOpen),
  });

  const handleApply = async () => {
    if (resultCount == null || resultCount === 0 || isFetching || isError) return;
    close();
    await waitForOverlayHistoryPop();
    applyFilters();
  };

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={(open) => { if (!open) close(); }}>
      <BottomSheet.Overlay className='z-[60]' />
      <BottomSheet.Body
        aria-describedby={undefined}
        data-testid='kindergarten-filter-sheet'
        className='z-[61] flex h-[calc(100dvh-var(--safe-area-inset-top,0px)-18px)] max-h-none flex-col overflow-hidden rounded-t-3xl'
      >
        <div className='flex h-7 shrink-0 justify-center pt-2.5'>
          <BottomSheet.Handle className='bg-primitive-neutral-400 m-0 h-1 w-10' />
        </div>
        <BottomSheet.Header className='border-line-100 h-[53px] shrink-0 border-b px-5 py-0'>
          <BottomSheet.Title className='text-lg leading-[26px]'>필터</BottomSheet.Title>
          <BottomSheet.CloseButton aria-label='필터 닫기' className='right-5 [&_svg]:size-[26px]' />
        </BottomSheet.Header>

        <FilterList isSelected={isLocalFilterSelected} onToggleOption={onToggleLocalFilter} />

        <BottomSheet.Footer className='bg-bg-0 px-x4 py-x5 gap-x2 grid shrink-0 grid-cols-2 pb-[calc(20px+var(--bottom-nav-inset,0px))]'>
          {isError && <p role='status' className='body2-regular text-text-tertiary col-span-2'>결과 수를 불러오지 못했어요.</p>}
          <ActionButton
            variant='secondaryLine'
            size='large'
            className='border-line-200 text-text-tertiary'
            disabled={localFilters.length === 0}
            onClick={onClearLocalFilters}
          >
            초기화
          </ActionButton>
          <ActionButton
            variant='primaryFill'
            size='large'
            disabled={resultCount == null || resultCount === 0 || isFetching || isError}
            onClick={handleApply}
          >
            {resultCount != null && !isFetching ? `결과보기 ${resultCount.toLocaleString()}곳` : '결과보기'}
          </ActionButton>
        </BottomSheet.Footer>
      </BottomSheet.Body>
    </BottomSheet.Root>
  );
};

export { FilterBottomSheet };
