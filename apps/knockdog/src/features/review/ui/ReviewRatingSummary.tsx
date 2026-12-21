import type { SchoolReviewSummary } from '@entities/review';

const SCORE_LABELS = [5, 4, 3, 2, 1] as const;

interface ReviewRatingSummaryProps {
  summary: SchoolReviewSummary;
}

function ReviewRatingSummary({ summary }: ReviewRatingSummaryProps) {
  const total = summary.totalCount;
  const score = summary.averageRating;
  const filledStarCount = summary.filledStarCount;
  const percents = summary.percentages;

  return (
    <div className='gap-x6 flex w-full items-center'>
      <div className='flex w-[114px] shrink-0 flex-col items-center gap-1.5'>
        <p className='text-text-primary w-full text-center text-[40px] leading-10 font-extrabold tracking-[-0.02em]'>
          {score.toFixed(1)}
        </p>
        <div className='flex w-full items-center justify-between'>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className='flex size-5 items-center justify-center'>
              {/* eslint-disable-next-line @next/next/no-img-element -- 별 SVG 원본 크기 유지 */}
              <img
                src={
                  index < filledStarCount
                    ? '/images/img_review_rating_star_fill.svg'
                    : '/images/img_review_rating_star.svg'
                }
                alt=''
              />
            </div>
          ))}
        </div>
        <p className='caption1-semibold text-fill-secondary-500 w-full text-center leading-[18px]'>
          리뷰 {total.toLocaleString('ko-KR')}개
        </p>
      </div>

      <div className='gap-x1_5 flex min-w-0 flex-1 flex-col'>
        {SCORE_LABELS.map((label, index) => {
          const percent = percents[index] ?? 0;

          return (
            <div key={label} className='gap-x2 flex items-center'>
              <p className='caption1-semibold text-fill-secondary-500 w-x2 shrink-0 leading-[18px]'>{label}</p>
              <div className='bg-fill-secondary-100 h-x1_5 relative min-w-0 flex-1 overflow-clip rounded-full'>
                <div
                  className='bg-fill-primary-500 absolute inset-y-0 left-0 rounded-full'
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className='caption1-regular text-text-caption w-[30px] shrink-0 text-right leading-[18px]'>
                {percent}%
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { ReviewRatingSummary };
