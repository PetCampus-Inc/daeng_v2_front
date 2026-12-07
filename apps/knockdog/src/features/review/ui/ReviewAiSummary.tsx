import { AiSparkle } from '@knockdog/icons';

import type { SchoolReviewSummary } from '@entities/review';

/** 리뷰 요약이 만들어지려면 필요한 똑독 리뷰 수 */
const AI_SUMMARY_MIN_REVIEW_COUNT = 3;

interface ReviewAiSummaryProps {
  summary: SchoolReviewSummary;
}

/**
 * AI 리뷰 요약 카드 (Figma ReviewAiSummary)
 * - 요약 있음(summary.aiSummary): 3줄 요약 + '리뷰 N개 기준' + 안내 문구
 * - 요약 없음 + 리뷰 3개 미만: 요약불가(C-07) — '똑독 리뷰가 3개 이상 모이면 AI가 요약해 드려요.' + 현재 개수 N/3
 * - 요약 없음 + 리뷰 3개 이상: 아직 요약이 만들어지기 전이라 Figma에 디자인이 없어 그리지 않는다.
 * 리뷰가 0개면 카드 자체를 그리지 않는다.
 */
function ReviewAiSummary({ summary }: ReviewAiSummaryProps) {
  const { aiSummary, totalCount } = summary;
  if (totalCount <= 0) return null;
  if (!aiSummary && totalCount >= AI_SUMMARY_MIN_REVIEW_COUNT) return null;

  if (!aiSummary) {
    return (
      <div className='bg-bg-50 radius-r3 gap-x1_5 p-x4 flex w-full items-center overflow-clip'>
        <AiSparkle className='text-primitive-neutral-300 size-x4_5 shrink-0' aria-hidden='true' />
        <div className='gap-x2 flex min-w-0 flex-1 items-center justify-between'>
          <p className='label-medium text-fill-secondary-500 min-w-0'>
            똑독 리뷰가 3개 이상 모이면 AI가 요약해 드려요.
          </p>
          <p className='caption1-semibold text-text-accent shrink-0'>
            {totalCount}/{AI_SUMMARY_MIN_REVIEW_COUNT}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className='bg-bg-50 radius-r3 gap-x3 p-x4 flex w-full flex-col overflow-clip'>
      <div className='gap-x2 py-x1 flex items-center justify-between'>
        <div className='gap-x1_5 flex items-center'>
          <AiSparkle className='text-text-accent size-x4_5 shrink-0' aria-hidden='true' />
          <p className='label-extrabold text-text-primary'>AI가 리뷰를 요약했어요</p>
        </div>
        <p className='caption1-semibold text-fill-secondary-500 shrink-0'>
          리뷰 {aiSummary.reviewCount.toLocaleString('ko-KR')}개 기준
        </p>
      </div>
      <ul className='gap-x1_5 flex flex-col'>
        {aiSummary.lines.map((line) => (
          <li key={line} className='gap-x2 flex items-start'>
            <span className='bg-fill-secondary-700 mt-x2 size-x1 shrink-0 rounded-full' aria-hidden='true' />
            <p className='label-medium text-text-primary min-w-0 flex-1'>{line}</p>
          </li>
        ))}
      </ul>
      <p className='caption2-medium text-fill-secondary-500'>AI가 리뷰를 요약한 내용이라 실제와 다를 수 있어요.</p>
    </div>
  );
}

export { ReviewAiSummary };
