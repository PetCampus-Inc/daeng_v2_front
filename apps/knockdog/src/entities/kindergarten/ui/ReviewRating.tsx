import { cn } from '@knockdog/ui/lib';

/** 평점과 리뷰 수가 제공된 목록·상세 화면에 표시하는 리뷰 요약 */
interface ReviewRatingProps {
  rating?: number | null;
  reviewCount?: number | null;
  compact?: boolean;
  /** 넘기면 후기로 이동하는 링크형(별 14px + 오른쪽 chevron)으로 그린다 */
  onClick?: () => void;
}

export function ReviewRating({ rating, reviewCount, compact = false, onClick }: ReviewRatingProps) {
  if (rating == null || reviewCount == null || !Number.isFinite(rating) || !Number.isFinite(reviewCount)) return null;

  if (onClick) {
    return (
      <button
        type='button'
        aria-label={`후기 ${reviewCount.toLocaleString()}개 보기`}
        onClick={onClick}
        className='gap-x0_5 flex h-x5 shrink-0 cursor-pointer items-center'
      >
        <svg className='text-fill-primary-500 size-x3_5 shrink-0' viewBox='0 0 14 14' fill='none' aria-hidden='true'>
          <path
            d='M7 1.45833L8.69167 5.01667L12.5417 5.48333L9.68333 8.16667L10.4417 12.0167L7 10.0917L3.55833 12.0167L4.31667 8.16667L1.45833 5.48333L5.30833 5.01667L7 1.45833Z'
            fill='currentColor'
          />
        </svg>
        <span className='body2-bold text-text-primary'>{rating.toFixed(1)}</span>
        <span className='body2-regular text-text-secondary whitespace-nowrap'>({reviewCount.toLocaleString()}개)</span>
        <svg className='text-fill-secondary-500 size-x3_5 shrink-0' viewBox='0 0 14 14' fill='none' aria-hidden='true'>
          <path
            d='M5.25 3.5L8.75 7L5.25 10.5'
            stroke='currentColor'
            strokeWidth='1.16667'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      </button>
    );
  }

  return (
    <div className={cn('flex h-x5 shrink-0 items-center', compact && 'body2-regular text-text-secondary gap-0.5')}>
      <svg className={cn('text-fill-primary-500 shrink-0', compact ? 'size-x3' : 'size-x5')} viewBox='0 0 20 20' fill='none' aria-hidden='true'>
        <path
          d='M10 1.875L12.305 6.547L17.461 7.296L13.73 10.933L14.61 16.068L10 13.645L5.39 16.068L6.27 10.933L2.539 7.296L7.695 6.547L10 1.875Z'
          fill='currentColor'
        />
      </svg>
      {compact ? (
        <span className='whitespace-nowrap'>{rating.toFixed(1)} ({reviewCount.toLocaleString()})</span>
      ) : (
        <>
          <span className='body2-bold text-text-primary'>{rating.toFixed(1)}</span>
          <span className='body2-semibold text-text-tertiary whitespace-nowrap'>({reviewCount.toLocaleString()}개)</span>
        </>
      )}
    </div>
  );
}
