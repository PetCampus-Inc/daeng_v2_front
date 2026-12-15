'use client';

import { useGuardianDiarySummaryQuery } from '@entities/guardian-diary';
import { getDiaryMonthMessage } from '../lib/diaryDashboard';
interface DiaryTileProps {
  label: string;
  value?: string;
  message?: string;
}

const DiaryTile = ({ label, value, message }: DiaryTileProps) => (
  <div className='bg-bg-50 radius-r5 flex min-h-[94px] min-w-0 flex-1 flex-col gap-1 px-[18px] py-3'>
    <dt className='text-text-tertiary text-sm leading-[18px] font-medium tracking-[-0.14px]'>{label}</dt>
    <dd className='h2-extrabold text-text-primary'>{value ?? '—'}</dd>
    {message && <dd className='caption1-regular text-text-accent -mt-0.5 break-keep'>{message}</dd>}
  </div>
);

export const GuardianDiaryDashboard = ({ petId }: { petId?: string | null }) => {
  const { data } = useGuardianDiarySummaryQuery(petId);
  return (
    <dl className='flex w-full gap-2 p-4'>
      <DiaryTile
        label='이번 달 일기'
        value={data && data.thisMonthCount + '편'}
        message={
          data &&
          (data.writtenToday && data.thisMonthCount <= data.lastMonthCount
            ? '오늘의 일기를 작성했어요!'
            : getDiaryMonthMessage(data.thisMonthCount, data.lastMonthCount))
        }
      />
      <DiaryTile
        label='연속 기록'
        value={data && data.streakDays + '일'}
        message={
          data &&
          (data.writtenToday
            ? '내일도 쓰면 ' + (data.streakDays + 1) + '일째!'
            : data.streakDays
              ? '오늘도 기록을 이어가요!'
              : '오늘부터 다시 시작해봐요!')
        }
      />
    </dl>
  );
};
