'use client';

import { getNoticeReadKey, isNoticeRead } from '../lib/guardianNoticeRead';
import { useSyncExternalStore } from 'react';
import Image from 'next/image';
import { ActionButton, Icon } from '@knockdog/ui';

import { useLiveAlbumLastViewedAt } from '@views/guardian-album-page/model/useGuardianAlbumLastViewed';
import { guardianKindergartenAttendingContent } from '@views/guardian-kindergarten-page/config/guardianKindergartenAttendingContent';
import { pushGuardianDailyNoticeDetail } from '@views/guardian-kindergarten-page/lib/pushGuardianDailyNoticeDetail';
import type { GuardianLinkedKindergarten } from '@views/guardian-kindergarten-page/model/guardianKindergartenConnection';
import { useGuardianDiarySegment } from '../model/guardianDiarySegment';
import { useGuardianSchoolConnectionsQuery } from '@entities/guardian-home';
import { useUserStore } from '@entities/user';
import { formatDateKey } from '@shared/lib/calendar-date';
import { GuardianNoticeMonth } from './GuardianNoticeMonth';
import { route } from '@shared/constants/route';
import { useStackNavigation } from '@shared/lib/bridge';

import { GuardianAlbumPhotoStack } from './GuardianAlbumPhotoStack';
import { GuardianDiarySegmentFrame } from './GuardianDiarySegmentFrame';
import { GuardianKindergartenHomeSegment } from './GuardianKindergartenHomeSegment';
import { GuardianDailyNoticeArrivedBanner } from './GuardianDailyNoticeCard';
import { GuardianLinkedKindergartenCard } from './GuardianLinkedKindergartenCard';

const subscribeToRead = (notify: () => void) => {
  const events = ['storage', 'guardian-notice-read', 'knockdog:native-tab-focus', 'focus'];
  events.forEach((event) => window.addEventListener(event, notify));
  return () => events.forEach((event) => window.removeEventListener(event, notify));
};

interface GuardianKindergartenAttendingStateProps {
  kindergarten: GuardianLinkedKindergarten;
  checkOutAt?: Date | null;
  hasDailyNotice: boolean;
  albumPhotos: string[];
  /** 오늘 앨범 프리뷰 중 가장 최근 업로드. 없으면 null */
  albumLatestCreatedAt?: number | null;
}

function GuardianKindergartenAttendingState({
  kindergarten,
  checkOutAt = null,
  hasDailyNotice,
  albumPhotos,
  albumLatestCreatedAt = null,
}: GuardianKindergartenAttendingStateProps) {
  const content = guardianKindergartenAttendingContent;
  const { push } = useStackNavigation();
  const lastViewedAt = useLiveAlbumLastViewedAt();
  const { petId } = useGuardianDiarySegment();
  const userId = useUserStore((state) => state.user?.userId);
  const { data: connections } = useGuardianSchoolConnectionsQuery({ userId, petId, enabled: Boolean(userId && petId) });
  const hasHistory = connections?.some((item) => item.disconnectedAt);
  const today = new Date();
  const readKey = getNoticeReadKey(userId, petId, kindergarten.id);
  const todayKey = formatDateKey(today);
  const isRead = useSyncExternalStore(
    subscribeToRead,
    () => isNoticeRead(readKey, todayKey),
    () => false
  );
  const isDismissed = Boolean(checkOutAt);
  const hasAlbumPhotos = albumPhotos.length > 0;
  const hasUnseenAlbumPhotos =
    hasAlbumPhotos && (albumLatestCreatedAt == null ? lastViewedAt === 0 : albumLatestCreatedAt > lastViewedAt);
  const showAlbumArrived = hasUnseenAlbumPhotos && (isDismissed ? hasDailyNotice : true);
  const handleNoticeOpen = (date: Date) => {
    pushGuardianDailyNoticeDetail(push, date, { schoolId: kindergarten.id });
  };
  const handleHistoryClick = () => {
    push({ pathname: route.kindergarten.connectionHistory.root });
  };

  const handleAlbumViewAllClick = () => {
    push({ pathname: route.kindergarten.album.root });
  };

  const handleAlbumShortcutClick = () => {
    push({ pathname: route.kindergarten.album.root, query: { from: 'home' } });
  };

  return (
    <GuardianDiarySegmentFrame>
      <div className='web:pb-[calc(var(--bottom-bar-height)+var(--floating-banner-offset,0px))] min-h-0 w-full flex-1 overflow-y-auto pb-(--bottom-bar-height)'>
        <GuardianKindergartenHomeSegment />
        {hasDailyNotice && !isRead && (
          <div className='px-4 pt-4'>
            <GuardianDailyNoticeArrivedBanner onViewClick={() => handleNoticeOpen(today)} />
          </div>
        )}
        <GuardianNoticeMonth schoolId={kindergarten.id} onOpen={handleNoticeOpen} />
        <div className='border-line-100 border-y-8 px-4 py-6'>
          <section className='flex w-full flex-col items-center gap-5'>
            <div className={`flex w-full items-center ${hasAlbumPhotos ? 'justify-between' : ''}`}>
              <p className='h3-extrabold text-text-primary'>{content.albumTitle}</p>
              {hasAlbumPhotos ? (
                <button
                  type='button'
                  className='gap-x1 flex items-center justify-center rounded px-2 py-1'
                  onClick={handleAlbumViewAllClick}
                >
                  <span className='label-semibold text-text-tertiary'>{content.albumViewAllLabel}</span>
                  <Icon icon='ChevronRight' className='text-fill-secondary-500 size-4' />
                </button>
              ) : null}
            </div>

            {hasAlbumPhotos ? (
              <div className='flex flex-col items-center gap-2'>
                <button
                  type='button'
                  className='relative'
                  onClick={handleAlbumShortcutClick}
                  aria-label={content.albumTitle}
                >
                  <GuardianAlbumPhotoStack photos={albumPhotos} />
                </button>
                {showAlbumArrived ? (
                  <p className='body2-bold text-center'>
                    <span className='text-text-accent'>{content.albumArrivedAccent}</span>
                    <span className='text-text-secondary'>{content.albumArrivedSuffix}</span>
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <div className='relative size-[200px] shrink-0'>
                  <Image
                    src={content.albumEmptyImageSrc}
                    alt={content.albumEmptyImageAlt}
                    fill
                    className='object-contain'
                    sizes='200px'
                    priority
                  />
                </div>
                <div className='flex w-[174px] flex-col items-center gap-4'>
                  <p className='body1-bold text-text-primary text-center'>{content.albumEmptyTitle}</p>
                  <ActionButton
                    type='button'
                    variant='primaryLine'
                    size='medium'
                    className='w-auto'
                    onClick={handleAlbumViewAllClick}
                  >
                    {content.albumPreviousLabel}
                    <Icon icon='ChevronRight' className='text-text-accent size-5' />
                  </ActionButton>
                </div>
              </>
            )}
          </section>
        </div>

        <section className='flex flex-col gap-3 px-4 pt-5 pb-24'>
          <GuardianLinkedKindergartenCard kindergarten={kindergarten} />
          {hasHistory && (
            <button
              type='button'
              className='bg-bg-100 radius-r5 flex w-full items-center justify-between px-4 py-5 text-left'
              onClick={handleHistoryClick}
            >
              <span className='flex flex-col gap-1'>
                <span className='body1-bold text-text-primary'>지난 알림장 찾아보기</span>
                <span className='caption1-regular text-text-tertiary'>
                  이전에 다녔던 유치원의 알림장을 찾아볼 수 있어요.
                </span>
              </span>
              <Icon icon='ChevronRight' className='text-fill-secondary-500 size-6' />
            </button>
          )}
        </section>
      </div>
    </GuardianDiarySegmentFrame>
  );
}

export { GuardianKindergartenAttendingState };
