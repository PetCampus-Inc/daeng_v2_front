'use client';

import { useGuardianDiaryMonthQuery, type DiaryMonthDay } from '@entities/guardian-diary';
import { addDays, addMonths, formatDateKey } from '@shared/lib/calendar-date';
import { isDiaryRemoved } from '@shared/lib/diary-write/diaryRecord';
import { countDiaryStreak, getDiaryMonthMessage } from '../lib/diaryDashboard';
import { toMonthQuery } from '../lib/pushGuardianDailyNoticeList';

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

const getSavedDates = (days: DiaryMonthDay[] | undefined, petId?: string | null) =>
  new Set(days?.filter((day) => !isDiaryRemoved(petId, day.id)).map((day) => day.date));

interface EarlierStreakProps {
  petId?: string | null;
  end: Date;
  total: number;
}

const StreakTile = ({ count }: { count?: number }) => (
  <DiaryTile
    label='연속 기록'
    value={count == null ? undefined : count + '일'}
    message={
      count == null ? undefined : count === 0 ? '오늘부터 다시 시작해봐요!' : '내일도 쓰면 ' + (count + 1) + '일 째!'
    }
  />
);

const EarlierStreak = ({ petId, end, total }: EarlierStreakProps) => {
  const { data } = useGuardianDiaryMonthQuery({ petId, yearMonth: toMonthQuery(end) });
  if (!data) return <StreakTile />;
  const { count, previousEnd } = countDiaryStreak(getSavedDates(data, petId), end);
  return previousEnd ? (
    <EarlierStreak petId={petId} end={previousEnd} total={total + count} />
  ) : (
    <StreakTile count={total + count} />
  );
};

interface GuardianDiaryDashboardProps {
  petId?: string | null;
  today: Date;
}

export const GuardianDiaryDashboard = ({ petId, today }: GuardianDiaryDashboardProps) => {
  const { data: current } = useGuardianDiaryMonthQuery({ petId, yearMonth: toMonthQuery(today) });
  const { data: previous } = useGuardianDiaryMonthQuery({ petId, yearMonth: toMonthQuery(addMonths(today, -1)) });
  const dates = getSavedDates(current, petId);
  const previousDates = getSavedDates(previous, petId);
  const end = dates.has(formatDateKey(today)) ? today : addDays(today, -1);
  const start = addMonths(today, previous ? -1 : 0);
  const { count, previousEnd } = countDiaryStreak(new Set([...dates, ...previousDates]), end, start);
  const isPending = !current || (!previous && (end < start || previousEnd !== null));
  return (
    <dl className='flex w-full gap-2 p-4'>
      <DiaryTile
        label='이번 달 일기'
        value={current ? dates.size + '편' : undefined}
        message={current && previous ? getDiaryMonthMessage(dates.size, previousDates.size) : undefined}
      />
      {isPending ? (
        <StreakTile />
      ) : previousEnd ? (
        <EarlierStreak petId={petId} end={previousEnd} total={count} />
      ) : (
        <StreakTile count={count} />
      )}
    </dl>
  );
};
