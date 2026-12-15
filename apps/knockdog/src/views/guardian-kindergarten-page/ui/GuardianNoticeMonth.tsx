'use client';

import { useState } from 'react';
import { useGuardianDailyNoticeDayAlbum } from '@views/guardian-daily-notice-page/model/useGuardianDailyNoticeDayAlbum';
import { DiaryCalendar, DiaryPhoto, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import type { GuardianSchoolConnection } from '@entities/guardian-home';
import { useGuardianAlbumMonthQuery } from '@entities/guardian-album';
import {
  useGuardianDailyNoticeMonthList,
  type GuardianDailyNoticeMonthItem,
} from '@views/guardian-daily-notice-list-page/model/useGuardianDailyNoticeMonthList';
import type { GuardianLinkedKindergarten } from '../model/guardianKindergartenConnection';
import { useUserStore } from '@entities/user';
import { formatNoticeClockTime } from '@views/guardian-daily-notice-page/lib/formatGuardianDailyNotice';
import { formatDateKey, isSameDay, startOfDay } from '@shared/lib/calendar-date';
import { AlbumImage } from '@shared/ui/album-image';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { formatDiaryWeekday } from '../lib/resolveGuardianDiaryDay';
import { toMonthQuery } from '../lib/pushGuardianDailyNoticeList';
import { useGuardianDiarySegment } from '../model/guardianDiarySegment';
import { NoticeBadges, resolveNoticeTimelinePreview } from './GuardianDailyNoticeCard';

interface NoticeCardProps {
  day: GuardianDailyNoticeMonthItem;
  photoCount?: number;
  onOpen?: (date: Date) => void;
}

const NoticeCard = ({ day, photoCount, onOpen }: NoticeCardProps) => {
  const { date, checkInAt, checkOutAt, dailyNotice, thumbnailUrl } = day;

  const times = [
    checkInAt && formatNoticeClockTime(checkInAt) + ' 등원',
    checkOutAt && formatNoticeClockTime(checkOutAt) + ' 하원',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <article className='bg-bg-50 radius-r5 flex w-full flex-col gap-3 px-5 py-6'>
      <div className='border-line-200 flex flex-wrap items-center justify-between gap-1 border-b pb-4'>
        <h3 className='body1-bold text-text-primary'>
          {date.getDate()}일 {formatDiaryWeekday(date)}
        </h3>
        <span className='caption1-regular text-text-tertiary'>{times}</span>
      </div>
      {!dailyNotice ? (
        <p className='body2-regular text-text-caption'>알림장이 아직 작성되지 않았어요</p>
      ) : (
        <>
          <NoticeBadges notice={dailyNotice} />
          <div className='flex items-center gap-3'>
            {thumbnailUrl && (
              <DiaryPhoto
                photoCount={photoCount}
                image={<AlbumImage src={thumbnailUrl} className='absolute inset-0' />}
              />
            )}
            <p className='body1-regular text-text-primary line-clamp-3 min-w-0 whitespace-pre-wrap'>
              {resolveNoticeTimelinePreview(dailyNotice)}
            </p>
          </div>
          <button
            type='button'
            className='label-semibold text-text-tertiary flex items-center gap-1 self-end py-1'
            onClick={() => onOpen?.(date)}
          >
            알림장 전체 보기 <Icon icon='ChevronRight' className='text-fill-secondary-500 size-4' />
          </button>
        </>
      )}
    </article>
  );
};

interface NoticeHistoryView {
  petId: string;
  month: Date;
  minMonth: Date;
  maxMonth: Date;
  isList: boolean;
  onMonthChange: (month: Date) => void;
  onListChange: (isList: boolean) => void;
  emptyList: React.ReactNode;
}

interface GuardianNoticeMonthProps {
  historyView?: NoticeHistoryView;
  kindergarten: Pick<GuardianLinkedKindergarten, 'id' | 'name'>;
  connections?: GuardianSchoolConnection[];
  isDisconnected?: boolean;
  onOpen?: (date: Date) => void;
}

export const GuardianNoticeMonth = ({
  kindergarten,
  historyView,
  connections,
  isDisconnected = false,
  onOpen,
}: GuardianNoticeMonthProps) => {
  const schoolId = kindergarten.id;
  const home = useGuardianDiarySegment();
  const petId = historyView?.petId ?? home.petId;
  const isList = historyView?.isList ?? home.isList;
  const setIsList = historyView?.onListChange ?? home.setIsList;
  const setLogMonth = historyView?.onMonthChange ?? home.setLogMonth;
  const userId = useUserStore((state) => state.user?.userId);
  const today = startOfDay(new Date());
  const month = historyView?.month ?? home.logMonth ?? today;
  const [selectedDate, setSelectedDate] = useState(today);
  const membershipPeriods = connections?.flatMap((connection) =>
    connection.schoolId === schoolId && connection.connectedAt
      ? [{ connectedAt: connection.connectedAt, disconnectedAt: connection.disconnectedAt }]
      : []
  );
  const { items, timeline, isPending, hasError, refetch } = useGuardianDailyNoticeMonthList({
    schoolId,
    petId,
    selectedMonth: month,
    membershipPeriods,
    isPetsReady: true,
    enabled: !isDisconnected || !isList,
  });
  const records = new Map(items.map((day) => [day.dateKey, day]));
  const selected = records.get(formatDateKey(selectedDate));
  const { photoCount } = useGuardianDailyNoticeDayAlbum({
    schoolId,
    date: formatDateKey(selectedDate),
    enabled: !isDisconnected && !isList && Boolean(selected?.dailyNotice && selected.thumbnailUrl),
  });
  const { data: album } = useGuardianAlbumMonthQuery({
    userId,
    petId,
    schoolId,
    yearMonth: toMonthQuery(month),
    enabled: !isDisconnected && Boolean(isList) && items.some((day) => day.dailyNotice && day.thumbnailUrl),
  });
  const counts = new Map(album?.days.map((day) => [day.dateKey, day.photoCount]));
  const toggle = (
    <div className='bg-bg-100 flex w-[108px] rounded-[10px] p-[3px]'>
      {['달력', '목록'].map((label, index) => {
        const active = Boolean(isList) === (index === 1);
        return (
          <button
            key={label}
            type='button'
            aria-pressed={active}
            className={cn(
              'caption1-semibold flex-1 rounded-lg py-1.5',
              active ? 'bg-bg-0 text-text-primary shadow-sm' : 'text-text-tertiary'
            )}
            onClick={() => setIsList?.(index === 1)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
  return (
    <section
      className={cn(
        'flex shrink-0 flex-col gap-6 px-4 pb-7',
        isDisconnected ? 'pt-2.5' : 'pt-6',
        historyView && 'flex-1'
      )}
    >
      <DiaryCalendar
        className='gap-4'
        month={month}
        minMonth={historyView?.minMonth}
        maxMonth={historyView?.maxMonth}
        today={today}
        onMonthChange={setLogMonth}
        value={selectedDate}
        onValueChange={setSelectedDate}
        headerAction={toggle}
        headerOnly={isList}
        renderDay={(date, select) => {
          const record = records.get(formatDateKey(date));
          const isSelected = isSameDay(date, selectedDate);
          const isToday = isSameDay(date, today);
          return (
            <button
              type='button'
              aria-label={date.getMonth() + 1 + '월 ' + date.getDate() + '일'}
              aria-pressed={isSelected}
              disabled={isDisconnected || date > today || !record?.dailyNotice}
              onClick={select}
              className={cn(
                'body2-semibold relative flex h-11 w-8 flex-col items-center justify-center rounded-lg',
                isSelected
                  ? 'bg-fill-primary-500 text-text-primary-inverse'
                  : date > today
                    ? 'text-text-caption'
                    : 'text-text-primary'
              )}
            >
              {date.getDate()}
              {isToday ? (
                <span className='caption2-semibold'>오늘</span>
              ) : (
                record?.checkInAt && (
                  <span
                    className={cn(
                      'absolute bottom-1 size-1.5 rounded-full',
                      isSelected ? 'bg-bg-0' : 'bg-fill-primary-500'
                    )}
                  />
                )
              )}
            </button>
          );
        }}
      />
      {!isList && (
        <p className='caption1-regular text-text-tertiary flex items-center justify-end gap-1'>
          <span className='bg-fill-primary-500 size-1.5 rounded-full' />이 날 등원 기록이 있어요
        </p>
      )}
      {isDisconnected ? (
        <p className='bg-bg-50 radius-r3 body2-bold text-text-secondary flex min-h-16 items-center justify-center px-4 text-center'>
          <span>
            <strong className='text-text-primary'>{kindergarten.name}</strong>에는 지금 연결되어 있지 않아요
          </span>
        </p>
      ) : hasError ? (
        <button type='button' onClick={() => void refetch()}>
          알림장 다시 불러오기
        </button>
      ) : isPending ? (
        <DelayedLoadingSpinner isLoading layout='content' />
      ) : isList && timeline.length ? (
        <div className='flex flex-col gap-3'>
          {timeline.map((row) =>
            row.type === 'notice' ? (
              <NoticeCard key={row.id} day={row.item} photoCount={counts.get(row.dateKey)} onOpen={onOpen} />
            ) : (
              <article key={row.id} className='bg-bg-100 radius-r5 flex flex-col gap-3 px-5 pt-6 pb-4'>
                <h3 className='body1-bold text-text-primary border-line-200 border-b pb-4'>
                  {row.date.getDate()}일 {formatDiaryWeekday(row.date)}
                </h3>
                <p className='body2-regular text-text-secondary'>
                  {kindergarten.name}
                  {row.type === 'connected' ? '을 다니기 시작했어요' : '과의 연결이 해제됐어요'}
                </p>
              </article>
            )
          )}
        </div>
      ) : isList && historyView ? (
        historyView.emptyList
      ) : !isList && selected?.dailyNotice ? (
        <NoticeCard day={selected} photoCount={photoCount} onOpen={onOpen} />
      ) : (
        <p className='bg-bg-50 radius-r5 body2-regular text-text-secondary py-6 text-center'>
          {!items.some((day) => day.dailyNotice)
            ? '이번 달에 도착한 알림장이 없어요'
            : toMonthQuery(selectedDate) === toMonthQuery(month)
              ? '이 날은 도착한 알림장이 없어요'
              : '알림장이 있는 날짜를 선택해 주세요'}
        </p>
      )}
    </section>
  );
};
