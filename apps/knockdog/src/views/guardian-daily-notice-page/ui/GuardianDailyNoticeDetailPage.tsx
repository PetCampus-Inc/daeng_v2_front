'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DogProfileAvatar } from '@shared/ui/dog-profile-avatar';
import { GuardianNoticeComments } from './GuardianNoticeComments';
import { DiaryOnboardingNoteBanner } from '@features/diary-onboarding';

import { useGuardianDiaryDateQuery } from '@entities/guardian-diary';
import {
  useGuardianSchoolConnectionsQuery,
  useReadGuardianNotice,
  type GuardianSchoolConnection,
} from '@entities/guardian-home';
import { useUserStore } from '@entities/user';
import { guardianDailyNoticeContent } from '@views/guardian-daily-notice-page/config/guardianDailyNoticeContent';
import {
  hasSavedDiaryRecord,
  shouldShowDiaryNoteBanner,
} from '@views/guardian-daily-notice-page/lib/shouldShowDiaryNoteBanner';
import {
  formatNoticeClockTime,
  formatNoticeUpdatedAt,
  parseDateQuery,
} from '@views/guardian-daily-notice-page/lib/formatGuardianDailyNotice';
import { useGuardianDailyNoticeDayAlbum } from '@views/guardian-daily-notice-page/model/useGuardianDailyNoticeDayAlbum';
import { GuardianDailyNoticeAlbumSection } from '@views/guardian-daily-notice-page/ui/GuardianDailyNoticeSections';
import { useGuardianCalendarDay } from '@views/guardian-kindergarten-page/model/useGuardianCalendarDay';
import { useGuardianKindergartenHome } from '@views/guardian-kindergarten-page/model/useGuardianKindergartenHome';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { useGuardianSelectedPetStore } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPetStore';
import { Header } from '@widgets/Header';
import { route } from '@shared/constants/route';
import { buildDiaryWriteTarget } from '@shared/lib/diary-write/buildDiaryWriteTarget';
import { isDiaryRemoved } from '@shared/lib/diary-write/diaryRecord';
import { useDiaryRecords } from '@shared/lib/diary-write/useDiaryRecords';
import { trackNotebookView } from '@shared/lib/analytics';
import { useStackNavigation } from '@shared/lib/bridge';
import { formatDateKey, isAfterDay, isBeforeDay, startOfDay } from '@shared/lib/calendar-date';
import {
  isPetIdInList,
  isUnavailableResourceError,
  parseNotificationEntrySource,
  useUnavailableNotificationAction,
} from '@shared/lib/notification';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';

const SAFE_AREA_INSET_TOP = 'max(var(--safe-area-inset-top, 0px), env(safe-area-inset-top, 0px))';

function parsePetIdQuery(value: string | null) {
  return value && /^\d+$/.test(value) ? value : null;
}

function parseSchoolIdQuery(value: string | null) {
  return value?.trim() ? value : null;
}

function parseRecordIdQuery(value: string | null) {
  return value && /^\d+$/.test(value) ? value : null;
}

/** notice 일자가 membership 기간(connectedAt~disconnectedAt) 안인지 */
function isNoticeDateInMembership(connection: GuardianSchoolConnection, noticeDate: Date) {
  if (!connection.connectedAt) return false;
  const connectedAt = startOfDay(connection.connectedAt);
  if (isBeforeDay(noticeDate, connectedAt)) return false;
  if (connection.disconnectedAt) {
    const disconnectedAt = startOfDay(connection.disconnectedAt);
    if (isAfterDay(noticeDate, disconnectedAt)) return false;
  }
  return true;
}

/**
 * linked school + notice 일자에 해당하는 membership (해제 이력 포함).
 * 일자에 맞는 건이 없으면 해당 학교 활성 → 전역 활성 순으로 폴백.
 */
function resolveActiveConnection(
  connections: GuardianSchoolConnection[] | undefined,
  linkedSchoolId: string | null | undefined,
  noticeDate: Date
) {
  const list = connections ?? [];
  const schoolList = linkedSchoolId ? list.filter((connection) => connection.schoolId === linkedSchoolId) : list;

  const covering = schoolList.find((connection) => isNoticeDateInMembership(connection, noticeDate)) ?? null;
  if (covering) return covering;

  if (linkedSchoolId) {
    const activeForSchool = schoolList.find((connection) => connection.disconnectedAt == null);
    if (activeForSchool) return activeForSchool;
  }

  return list.find((connection) => connection.disconnectedAt == null) ?? null;
}

function GuardianDailyNoticeDetailPage() {
  const content = guardianDailyNoticeContent;
  const searchParams = useSearchParams();
  const { push } = useStackNavigation();
  const { leaveUnavailableStackPage } = useUnavailableNotificationAction();
  const petIdFromQuery = parsePetIdQuery(searchParams.get('petId'));
  const schoolIdFromQuery = parseSchoolIdQuery(searchParams.get('schoolId'));
  const recordIdFromQuery = parseRecordIdQuery(searchParams.get('attendanceRecordId'));
  const entrySource = parseNotificationEntrySource(searchParams.get('source'));
  const setSelectedPetId = useGuardianSelectedPetStore((state) => state.setSelectedPetId);
  const userId = useUserStore((state) => state.user?.userId);
  const { pets, selectedPetId: storePetId, isPetsReady, isPetsError } = useGuardianSelectedPet();
  const canValidatePetList = isPetsReady && !isPetsError;
  const isQueryPetMissing = petIdFromQuery != null && canValidatePetList && !isPetIdInList(pets, petIdFromQuery);
  const { isHomeReady, linkedKindergarten } = useGuardianKindergartenHome({
    petId: petIdFromQuery,
    enabled: petIdFromQuery == null || (isPetsReady && !isQueryPetMissing),
  });
  const selectedPetId = petIdFromQuery || storePetId;
  const selectedDogName = pets.find((pet) => pet.id === selectedPetId)?.name;

  const { data: connections, isPending: isConnectionsPending } = useGuardianSchoolConnectionsQuery({
    userId,
    petId: selectedPetId,
    enabled: Boolean(userId) && Boolean(selectedPetId) && !isQueryPetMissing,
  });

  useEffect(() => {
    if (!petIdFromQuery || !canValidatePetList) return;
    if (!isPetIdInList(pets, petIdFromQuery)) return;
    setSelectedPetId(petIdFromQuery);
  }, [canValidatePetList, petIdFromQuery, pets, setSelectedPetId]);

  const dateQueryValue = searchParams.get('date');
  const selectedDate = useMemo(() => startOfDay(parseDateQuery(dateQueryValue) ?? new Date()), [dateQueryValue]);
  const activeConnection = useMemo(
    () => resolveActiveConnection(connections, schoolIdFromQuery ?? linkedKindergarten?.id, selectedDate),
    [connections, linkedKindergarten?.id, schoolIdFromQuery, selectedDate]
  );
  /** URL schoolId > 선택일 membership > 현재 연결(이력 없을 때) */
  const schoolId = schoolIdFromQuery ?? activeConnection?.schoolId ?? linkedKindergarten?.id ?? null;

  const connection = connections?.find((item) => item.schoolId === schoolId);
  const currentSchool = linkedKindergarten?.id === schoolId ? linkedKindergarten : null;
  const schoolName = currentSchool?.name || connection?.name || '유치원';
  const schoolImage = currentSchool?.imageUrl || connection?.imageUrl;
  const selectedDateKey = formatDateKey(selectedDate);
  const isWaitingForMembership = isConnectionsPending && !schoolIdFromQuery;
  const {
    checkInAt,
    checkOutAt,
    dailyNotice,
    error: calendarError,
    isPending,
    refetch,
  } = useGuardianCalendarDay({
    selectedDate,
    petId: petIdFromQuery,
    schoolId,
    enabled: !isQueryPetMissing && Boolean(schoolId),
  });
  const diaryRecords = useDiaryRecords();
  const { data: diaryDate, isLoading: isDiaryDateLoading } = useGuardianDiaryDateQuery({
    petId: selectedPetId,
    date: selectedDateKey,
    enabled: Boolean(selectedPetId) && !isQueryPetMissing,
  });
  const serverDiaryId = diaryDate?.diary?.id;
  const hasWrittenDiary =
    hasSavedDiaryRecord(diaryRecords, selectedDateKey, selectedPetId) ||
    (Boolean(serverDiaryId) && !isDiaryRemoved(selectedPetId, serverDiaryId));
  const showDiaryNoteBanner = !isDiaryDateLoading && shouldShowDiaryNoteBanner(Boolean(dailyNotice), hasWrittenDiary);
  const hasMismatchedRecord =
    recordIdFromQuery != null &&
    !isPending &&
    !calendarError &&
    dailyNotice?.recordId !== recordIdFromQuery;
  const isTargetUnavailable =
    isQueryPetMissing || hasMismatchedRecord || isUnavailableResourceError(calendarError);

  const { mutate: readNotice } = useReadGuardianNotice();
  const readRequest = useRef<{ recordId: string; phase: 'pending' | 'success' } | null>(null);
  const queuedOnlineRetry = useRef(false);
  const [readRetry, setReadRetry] = useState(0);
  useEffect(() => {
    const retryRead = () => {
      const request = readRequest.current;
      if (request?.phase === 'pending') {
        queuedOnlineRetry.current = true;
        return;
      }
      if (request?.phase === 'success') return;
      setReadRetry((current) => current + 1);
    };
    window.addEventListener('online', retryRead);
    return () => window.removeEventListener('online', retryRead);
  }, []);
  useEffect(() => {
    if (hasMismatchedRecord || !dailyNotice?.recordId || !userId || !selectedPetId) return;
    const recordId = dailyNotice.recordId;
    const request = readRequest.current;
    if (request?.recordId === recordId && (request.phase === 'pending' || request.phase === 'success')) return;
    readRequest.current = { recordId, phase: 'pending' };
    readNotice(
      { recordId, userId, petId: selectedPetId },
      {
        onSuccess: () => {
          if (readRequest.current?.recordId !== recordId) return;
          readRequest.current = { recordId, phase: 'success' };
          queuedOnlineRetry.current = false;
        },
        onError: () => {
          if (readRequest.current?.recordId !== recordId || readRequest.current.phase !== 'pending') return;
          readRequest.current = null;
          if (!queuedOnlineRetry.current) return;
          queuedOnlineRetry.current = false;
          setReadRetry((current) => current + 1);
        },
      }
    );
  }, [dailyNotice?.recordId, hasMismatchedRecord, userId, selectedPetId, readNotice, readRetry]);
  useEffect(() => {
    if (!dailyNotice || isPending) return;

    trackNotebookView({ entry_point: 'calendar', connection_context: 'current' });
  }, [dailyNotice, isPending, selectedDateKey, selectedPetId, userId, schoolId]);

  useEffect(() => {
    if (!isTargetUnavailable) return;
    leaveUnavailableStackPage(entrySource);
  }, [entrySource, isTargetUnavailable, leaveUnavailableStackPage]);
  const {
    photos: albumPhotos,
    photoCount: albumPhotoCount,
    hasPhotos: hasAlbumPhotos,
    isError: isAlbumError,
  } = useGuardianDailyNoticeDayAlbum({
    schoolId,
    date: selectedDateKey,
    enabled: !isQueryPetMissing && Boolean(schoolId),
  });

  const checkInLabel = checkInAt ? formatNoticeClockTime(checkInAt) : content.emptyTimeLabel;
  const checkOutLabel = checkOutAt ? formatNoticeClockTime(checkOutAt) : null;
  const updatedAtDate = dailyNotice?.updatedAt ? new Date(dailyNotice.updatedAt) : null;
  const updatedAtLabel =
    updatedAtDate && !Number.isNaN(updatedAtDate.getTime())
      ? formatNoticeUpdatedAt(updatedAtDate, content.updatedAtSuffix)
      : null;

  const isLoading =
    isTargetUnavailable || !isPetsReady || isWaitingForMembership || (!schoolId ? !isHomeReady : isPending);
  const showWritingInProgress = Boolean(checkInAt || checkOutAt) && !dailyNotice;
  const chips = [
    ['컨디션', dailyNotice?.conditionLabel],
    ['간식', dailyNotice?.snack],
    ['배변', [dailyNotice?.stoolLabel, dailyNotice?.poopMemo].filter(Boolean).join(' · ')],
  ].filter(([, value]) => value);
  const handleAlbumViewClick = () => {
    // 해당 일자 앨범 모아보기(그리드)
    push({
      pathname: route.kindergarten.album.root,
      query: {
        date: selectedDateKey,
        grid: '1',
        ...(schoolId ? { schoolId } : {}),
      },
    });
  };

  const handleAlbumPhotoClick = (photoId: string) => {
    // 해당 사진 앨범 상세 슬라이드
    push({
      pathname: route.kindergarten.album.root,
      query: {
        date: selectedDateKey,
        photoId,
        ...(schoolId ? { schoolId } : {}),
      },
    });
  };

  const body = (
    <div className='flex flex-col gap-5 px-4 py-5'>
      <div className='flex items-center gap-3'>
        <DogProfileAvatar
          name={schoolName}
          imageUrl={schoolImage || undefined}
          className='size-[52px] shrink-0'
          pawClassName='text-fill-secondary-300'
        />
        <div className='flex min-w-0 flex-col gap-0.5'>
          <h1 className='h3-semibold text-text-primary break-keep'>{schoolName}</h1>
          <p className='caption1-regular text-text-tertiary'>
            {checkInLabel} 등원{checkOutLabel && ' · ' + checkOutLabel + ' 하원'}
          </p>
        </div>
      </div>
      {dailyNotice ? (
        <section className='flex flex-col gap-2'>
          {chips.length > 0 && (
            <div className='flex flex-wrap gap-2'>
              {chips.map(([label, value]) => (
                <span
                  key={label}
                  className='border-line-200 radius-r2 caption1-semibold text-text-secondary flex max-w-full items-start gap-1 border px-2 py-0.5'
                >
                  <span className='text-text-caption shrink-0'>{label}</span>
                  <span className='[overflow-wrap:anywhere] whitespace-pre-wrap'>{value}</span>
                </span>
              ))}
            </div>
          )}
          {dailyNotice.body && (
            <p className='bg-bg-100 radius-r2 body2-regular text-text-primary p-4 [overflow-wrap:anywhere] whitespace-pre-wrap'>
              {dailyNotice.body}
            </p>
          )}
          {updatedAtLabel && <p className='caption1-regular text-text-tertiary text-right'>{updatedAtLabel}</p>}
        </section>
      ) : (
        <div className='bg-bg-50 radius-r5 flex min-h-48 flex-col items-center justify-center gap-1 text-center'>
          <p className='body1-medium text-text-secondary'>
            {showWritingInProgress ? content.writingInProgressTitle : content.emptyNoticeMessage}
          </p>
          {showWritingInProgress && (
            <p className='body2-regular text-text-tertiary'>{content.writingInProgressDescription}</p>
          )}
        </div>
      )}
      {(hasAlbumPhotos || isAlbumError) && (
        <div className='pt-3'>
          <GuardianDailyNoticeAlbumSection
            photos={albumPhotos}
            photoCount={albumPhotoCount}
            hasError={isAlbumError}
            onAlbumClick={handleAlbumViewClick}
            onPhotoClick={handleAlbumPhotoClick}
          />
        </div>
      )}
      {showDiaryNoteBanner && (
        <DiaryOnboardingNoteBanner
          dogName={selectedDogName}
          petId={selectedPetId}
          onWrite={() => push(buildDiaryWriteTarget({ date: selectedDate, schoolId, fromNotice: true }))}
        />
      )}
    </div>
  );

  return (
    <div
      className='bg-bg-0 flex h-dvh flex-col pb-(--safe-area-inset-bottom,0px)'
      style={{ marginTop: 'calc(-1 * ' + SAFE_AREA_INSET_TOP + ')', paddingTop: SAFE_AREA_INSET_TOP }}
    >
      <Header className='shrink-0'>
        <Header.LeftSection>
          <Header.BackButton />
        </Header.LeftSection>
        <Header.Title>
          {selectedDate.getMonth() + 1}월 {selectedDate.getDate()}일 알림장
        </Header.Title>
      </Header>
      {isLoading ? (
        <DelayedLoadingSpinner isLoading layout='content' />
      ) : calendarError ? (
        <button type='button' className='m-auto' onClick={() => void refetch()}>
          알림장 다시 불러오기
        </button>
      ) : dailyNotice?.recordId && userId ? (
        <GuardianNoticeComments
          commentId={searchParams.get('commentId')}
          key={dailyNotice.recordId}
          userId={userId}
          recordId={dailyNotice.recordId}
        >
          {body}
        </GuardianNoticeComments>
      ) : (
        <div className='min-h-0 flex-1 overflow-y-auto'>{body}</div>
      )}
    </div>
  );
}

export { GuardianDailyNoticeDetailPage };
