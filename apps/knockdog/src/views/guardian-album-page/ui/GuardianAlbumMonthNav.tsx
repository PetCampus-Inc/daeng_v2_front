'use client';

import { Icon } from '@knockdog/ui';

import { guardianAlbumContent } from '@views/guardian-album-page/config/guardianAlbumContent';
import { formatKoreanYearMonth } from '@views/guardian-kindergarten-page/lib/formatGuardianKindergartenDate';

interface GuardianAlbumMonthNavProps {
  month: Date;
  canGoPrevMonth: boolean;
  canGoNextMonth: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onYearMonthClick: () => void;
  onSearchClick: () => void;
}

function GuardianAlbumMonthNav({
  month,
  canGoPrevMonth,
  canGoNextMonth,
  onPrevMonth,
  onNextMonth,
  onYearMonthClick,
  onSearchClick,
}: GuardianAlbumMonthNavProps) {
  const { monthNav } = guardianAlbumContent;

  return (
    <div data-testid='guardian-album-month-nav' className='bg-bg-0 relative flex w-full shrink-0 items-center justify-center p-4'>
      <div className='gap-x2 flex flex-1 items-center justify-center'>
        <button
          type='button'
          className={`inline-flex size-6 items-center justify-center ${canGoPrevMonth ? '' : 'opacity-30'}`}
          data-testid='guardian-album-prev-month'
          data-can-go-prev={canGoPrevMonth}
          aria-label={monthNav.prevAriaLabel}
          onClick={onPrevMonth}
        >
          <Icon icon='ChevronLeft' className='text-fill-secondary-500 size-6' />
        </button>
        <button
          type='button'
          data-testid='guardian-album-month-label'
          className='h3-extrabold text-text-primary'
          aria-label={monthNav.yearMonthAriaLabel}
          onClick={onYearMonthClick}
        >
          {formatKoreanYearMonth(month)}
        </button>
        <button
          type='button'
          className={`inline-flex size-6 items-center justify-center ${canGoNextMonth ? '' : 'opacity-30'}`}
          aria-label={monthNav.nextAriaLabel}
          onClick={onNextMonth}
        >
          <Icon icon='ChevronRight' className='text-fill-secondary-500 size-6' />
        </button>
      </div>

      <button
        type='button'
        className='absolute top-1/2 right-4 inline-flex size-6 -translate-y-1/2 items-center justify-center'
        aria-label={monthNav.searchAriaLabel}
        onClick={onSearchClick}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- 디자인 제공 PNG 아이콘 */}
        <img
          src={monthNav.searchIconSrc}
          alt=''
          width={20}
          height={20}
          className='size-5'
          draggable={false}
        />
      </button>
    </div>
  );
}

export { GuardianAlbumMonthNav };
