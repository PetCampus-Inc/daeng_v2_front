'use client';

import { GuardianNoticeComments } from '@views/guardian-daily-notice-page/ui/GuardianNoticeComments';
import { AttendanceDayCard } from '@views/owner/member-profile/ui/AttendanceRecordSection';
import { useParams, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { overlay } from 'overlay-kit';
import { ActionButton, Icon } from '@knockdog/ui';
import Image from 'next/image';

import {
  CONDITION_LABELS,
  CONDITION_OPTIONS,
  NOTICE_WRITE_STOOL_OPTIONS,
  ownerDailyNoticeWriteContent,
  type NoticeWriteStoolStatus,
} from '@views/owner-daily-notice-write-page/config/ownerDailyNoticeWriteContent';
import {
  createNoticeWriteDateFromQuery,
  isPastNoticeWriteDate,
} from '@views/owner-daily-notice-write-page/lib/formatNoticeWriteDate';
import { openExpiredNoticeDialog } from '@views/owner-daily-notice-write-page/lib/useExpiredNoticeDialog';
import { NoticeMemoTextarea } from '@views/owner-daily-notice-write-page/ui/NoticeMemoTextarea';
import { NoticeScheduleSheet } from '@views/owner-daily-notice-write-page/ui/NoticeScheduleSheet';
import { NoticeSentFollowUpSheet } from '@views/owner-daily-notice-write-page/ui/NoticeSentFollowUpSheet';
import { ShortMemoTextarea } from '@views/owner-daily-notice-write-page/ui/ShortMemoTextarea';

import { consumeLoadedNoticeTemplateContent, peekLoadedNoticeTemplateContent } from '@entities/owner-notice-template';
import {
  buildAttendanceRecordPayload,
  normalizeAttendanceRecordCondition,
  normalizeAttendanceRecordPoop,
  OWNER_ATTENDANCE_SNACKS_QUERY_KEY,
  ownerAttendanceRecordQueryKey,
  toAttendanceRecordDtoFromPayload,
  useAttendanceRecordMutation,
  useAttendanceRecordQuery,
  useAttendanceSnackMutation,
  useAttendanceSnacksQuery,
  type AttendanceRecordCondition,
} from '@entities/owner-attendance-record';
import {
  OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY,
  getAttendanceCheckinoutToday,
  toAttendanceCheckinoutToday,
  useAttendanceCheckinoutTodayQuery,
  type AttendanceCheckinoutTodayItem,
} from '@entities/owner-attendance-checkinout';
import { findOwnerMemberByDogName, findOwnerMemberByPetId, useOwnerMembersQuery } from '@entities/owner-member';
import { useOwnerPetGuardianQuery, useOwnerPetQuery } from '@entities/owner-pet';
import { formatAge } from '@entities/pet';
import { useUserStore } from '@entities/user';

import { Header } from '@widgets/Header';

import { ApiError } from '@shared/api';
import {
  formatScheduleClock,
  toScheduleClockLabel,
  toScheduleMinutes,
  toScheduleTime,
} from '@shared/lib/owner-notice-schedule/noticeSchedule';
import { isDemoModeActive } from '@shared/lib/demo-mode';
import { route } from '@shared/constants/route';
import { STORAGE_KEYS } from '@shared/constants/storage';
import {
  createAnalyticsId,
  trackNotebookComposeStart,
  trackNotebookSent,
  trackNotebookUpdated,
} from '@shared/lib/analytics';
import { openConfirmDialog, useStackNavigation, useNativeBackHandler } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { safeLocalStorage, safeSessionStorage } from '@shared/lib/storage';
import { BottomCta } from '@shared/ui/bottom-cta';
import { DogProfileAvatar } from '@shared/ui/dog-profile-avatar';
import { ActionLoadingOverlay } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

import { clearCanceledSchedule, resolveNoticeSchedule } from '../lib/resolveNoticeSchedule';

interface NoticeDraft {
  selectedConditionId: AttendanceRecordCondition | null;
  snack: string;
  selectedStoolStatus: NoticeWriteStoolStatus | null;
  stoolMemo: string;
  notice: string;
}

interface NoticeSendAttempt {
  idempotencyKey: string;
  payloadSignature: string;
}

function getDraftStorageKey(noticeId: string, dateKey: string) {
  return `${STORAGE_KEYS.OWNER_DAILY_NOTICE_DRAFT_PREFIX}${noticeId}:${dateKey}`;
}

function getTemplateRoundTripStorageKey(noticeId: string) {
  return `${STORAGE_KEYS.OWNER_NOTICE_TEMPLATE_ROUNDTRIP}:${noticeId}`;
}

function markTemplateRoundTrip(noticeId: string) {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(getTemplateRoundTripStorageKey(noticeId), '1');
}

function consumeTemplateRoundTrip(noticeId: string): boolean {
  if (typeof window === 'undefined') return false;
  const key = getTemplateRoundTripStorageKey(noticeId);
  const exists = sessionStorage.getItem(key) !== null;
  if (exists) sessionStorage.removeItem(key);
  return exists;
}

function peekTemplateRoundTrip(noticeId: string): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(getTemplateRoundTripStorageKey(noticeId)) !== null;
}

function readApiCode(error: unknown) {
  return error instanceof ApiError ? String(error.code) : '';
}

function isOpenNoticeTarget(item: AttendanceCheckinoutTodayItem) {
  return (
    !item.disconnected &&
    (item.status === 'CHECKED_IN' || item.status === 'CHECKED_OUT') &&
    !item.attendanceRecordSent &&
    item.attendanceRecordStatus !== 'SENT' &&
    item.attendanceRecordStatus !== 'SCHEDULED'
  );
}

function normalizeConditionOptionId(value: unknown): AttendanceRecordCondition | null {
  return normalizeAttendanceRecordCondition(value);
}

function isNoticeWriteStoolStatus(value: unknown): value is NoticeWriteStoolStatus {
  return NOTICE_WRITE_STOOL_OPTIONS.some((option) => option.id === value);
}

function normalizeNoticeWriteStoolStatus(value: unknown): NoticeWriteStoolStatus | null {
  const normalized = normalizeAttendanceRecordPoop(value);
  return isNoticeWriteStoolStatus(normalized) ? normalized : null;
}

function normalizeNoticeDraft(value: unknown): NoticeDraft | null {
  if (!value || typeof value !== 'object') return null;

  const draft = value as Record<string, unknown>;

  return {
    selectedConditionId: normalizeConditionOptionId(draft.selectedConditionId),
    snack: typeof draft.snack === 'string' ? draft.snack : '',
    selectedStoolStatus: normalizeNoticeWriteStoolStatus(draft.selectedStoolStatus),
    stoolMemo: typeof draft.stoolMemo === 'string' ? draft.stoolMemo : '',
    notice: typeof draft.notice === 'string' ? draft.notice : '',
  };
}

function loadNoticeDraft(noticeId: string, dateKey: string): NoticeDraft | null {
  if (typeof window === 'undefined') return null;

  const raw = localStorage.getItem(getDraftStorageKey(noticeId, dateKey));
  if (!raw) return null;

  try {
    return normalizeNoticeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

function saveNoticeDraft(noticeId: string, dateKey: string, draft: NoticeDraft) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(getDraftStorageKey(noticeId, dateKey), JSON.stringify(draft));
}

function clearNoticeDraft(noticeId: string, dateKey: string) {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getDraftStorageKey(noticeId, dateKey));
}

const EMPTY_NOTICE_DRAFT: NoticeDraft = {
  selectedConditionId: null,
  snack: '',
  selectedStoolStatus: null,
  stoolMemo: '',
  notice: '',
};

function areNoticeDraftsEqual(a: NoticeDraft, b: NoticeDraft) {
  return (
    a.selectedConditionId === b.selectedConditionId &&
    a.snack === b.snack &&
    a.selectedStoolStatus === b.selectedStoolStatus &&
    a.stoolMemo === b.stoolMemo &&
    a.notice === b.notice
  );
}

/**
 * 원장 일과 탭 — 원생별 알림장 작성 페이지
 */
function OwnerDailyNoticeWritePage() {
  const search = useSearchParams();
  const date = search.get('date');
  const recordId = search.get('attendanceRecordId');
  return recordId && date ? (
    <OwnerNoticeDetail date={date} recordId={recordId} commentId={search.get('commentId')} />
  ) : (
    <OwnerNoticeEditor />
  );
}

function OwnerNoticeDetail({
  date,
  recordId,
  commentId,
}: {
  date: string;
  recordId: string;
  commentId: string | null;
}) {
  const { id } = useParams<{ id: string }>();
  const userId = useUserStore((state) => state.user?.userId);
  const { data: record, isPending } = useAttendanceRecordQuery({ petId: id, date });
  return (
    <div className='flex h-full flex-col'>
      <Header>
        <Header.LeftSection>
          <Header.BackButton />
        </Header.LeftSection>
        <Header.Title>알림장</Header.Title>
      </Header>
      <div className='min-h-0 flex-1 overflow-y-auto'>
        {isPending ? (
          <p role='status'>알림장을 불러오는 중이에요.</p>
        ) : record?.id === recordId && record.status === 'SENT' ? (
          <>
            <AttendanceDayCard date={new Date(date + 'T00:00:00')} record={record} />
            {userId && (
              <OwnerComments
                key={recordId}
                userId={userId}
                recordId={recordId}
                read={!!record.guardianReadAt}
                commentId={commentId}
              />
            )}
          </>
        ) : (
          <p className='p-5'>알림장을 찾을 수 없어요.</p>
        )}
      </div>
    </div>
  );
}
function OwnerComments({
  userId,
  recordId,
  read,
  commentId,
  pinInput = false,
  children,
}: {
  userId: string;
  recordId: string;
  read: boolean;
  commentId?: string | null;
  pinInput?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      {pinInput ? null : (
        <p className='caption1-regular text-text-tertiary px-4 pb-4'>{read ? '보호자 읽음' : '보호자 안 읽음'}</p>
      )}
      <GuardianNoticeComments owner pinInput={pinInput} userId={userId} recordId={recordId} commentId={commentId}>
        {children}
      </GuardianNoticeComments>
    </>
  );
}
function OwnerNoticeEditor() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const noticeId = params?.id;
  const isEditQuery = searchParams.get('mode') === 'edit';
  const [noticeWriteDate] = useState(() => createNoticeWriteDateFromQuery(searchParams.get('date')));
  const isExpired = searchParams.get('expired') === 'true' || isPastNoticeWriteDate(noticeWriteDate.dateKey);
  const { pushForResult, replace, reset } = useStackNavigation();
  const queryClient = useQueryClient();
  const userId = useUserStore((state) => state.user?.userId);
  const { draftMutation, sendMutation, reserveMutation, cancelScheduleMutation } = useAttendanceRecordMutation();
  const { data: attendanceRecord } = useAttendanceRecordQuery({
    petId: noticeId,
    date: noticeWriteDate.dateKey,
  });
  const { data: membersData } = useOwnerMembersQuery({ userId });
  const { data: todayAttendance } = useAttendanceCheckinoutTodayQuery({
    date: noticeWriteDate.dateKey,
    userId,
    enabled: Boolean(userId),
  });
  const resolvedPetId = attendanceRecord ? String(attendanceRecord.petId) : noticeId;
  const { data: pet } = useOwnerPetQuery({ petId: resolvedPetId });
  const { data: petGuardian } = useOwnerPetGuardianQuery({
    petId: resolvedPetId,
    enabled: Boolean(resolvedPetId),
  });
  const members = membersData?.members ?? [];
  const studentByPetId = findOwnerMemberByPetId(members, resolvedPetId);
  const studentByDogName = findOwnerMemberByDogName(members, pet?.name);
  const student = studentByPetId ?? studentByDogName;
  const [selectedConditionId, setSelectedConditionId] = useState<AttendanceRecordCondition | null>(null);
  const [snack, setSnack] = useState('');
  const [selectedStoolStatus, setSelectedStoolStatus] = useState<NoticeWriteStoolStatus | null>(null);
  const [stoolMemo, setStoolMemo] = useState('');
  const [notice, setNotice] = useState('');
  const [isEditingSent, setIsEditingSent] = useState(isEditQuery);
  const [isDogMenuOpen, setIsDogMenuOpen] = useState(false);
  const [isSnackMenuOpen, setIsSnackMenuOpen] = useState(false);
  const [isCustomSnack, setIsCustomSnack] = useState(false);
  const [isNoticeMissing, setIsNoticeMissing] = useState(false);
  const [isConditionMissing, setIsConditionMissing] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<'create' | 'change'>('create');
  const [followUp, setFollowUp] = useState<{
    kind: 'sent' | 'scheduled';
    timeLabel?: string;
    remainingCount: number;
    nextPetId: string;
    nextName: string;
    nextImageUrl: string | null;
  } | null>(null);
  const [scheduleSession, setScheduleSession] = useState(0);
  const noticeSectionRef = useRef<HTMLElement>(null);
  const conditionSectionRef = useRef<HTMLElement>(null);
  const [hydratedRecordKey, setHydratedRecordKey] = useState<string | null>(null);
  const hasOpenedEntryDialogRef = useRef(false);
  const draftRef = useRef<NoticeDraft>(EMPTY_NOTICE_DRAFT);
  /** 임시저장/서버 hydrate 기준 — 이후 수정분만 이탈 모달 */
  const persistedDraftRef = useRef<NoticeDraft>(EMPTY_NOTICE_DRAFT);
  const isExitDialogOpenRef = useRef(false);
  const sendAttemptRef = useRef<NoticeSendAttempt | null>(null);
  const followUpRequestRef = useRef(0);

  useLayoutEffect(() => {
    return () => {
      followUpRequestRef.current += 1;
    };
  }, [noticeId]);

  const currentTodayItem = todayAttendance?.items.find((item) => item.petId === noticeId);
  const { hasSentRecord, isScheduled, scheduledAt } = resolveNoticeSchedule(attendanceRecord, currentTodayItem);
  const isReadOnly = hasSentRecord && !isEditingSent;
  const canDraftSave = !hasSentRecord && !isScheduled;
  const isEditMode = hasSentRecord && isEditingSent;
  const hasTrackedComposeStartRef = useRef(false);

  useEffect(() => {
    if (!noticeId || isEditMode || hasTrackedComposeStartRef.current) return;
    hasTrackedComposeStartRef.current = true;
    const draft = loadNoticeDraft(noticeId, noticeWriteDate.dateKey);
    trackNotebookComposeStart({
      compose_id: createAnalyticsId(),
      entry_point: 'attendance',
      draft_restored: draft ? 1 : 0,
    });
  }, [isEditMode, noticeId, noticeWriteDate.dateKey]);
  const recordHydrateKey = attendanceRecord
    ? `${attendanceRecord.petId}:${attendanceRecord.date}:${attendanceRecord.status}`
    : null;

  if (attendanceRecord && recordHydrateKey && recordHydrateKey !== hydratedRecordKey) {
    setHydratedRecordKey(recordHydrateKey);

    // 템플릿 왕복 remount: API hydrate로 로컬 작성값을 덮지 않고 draft(+템플릿 본문) 복원
    const isTemplateRoundTrip = noticeId != null && peekTemplateRoundTrip(noticeId);
    const pendingTemplate = noticeId != null ? peekLoadedNoticeTemplateContent(noticeId) : null;
    const draft = noticeId != null ? loadNoticeDraft(noticeId, noticeWriteDate.dateKey) : null;

    if ((isTemplateRoundTrip || pendingTemplate !== null) && draft) {
      const nextDraft: NoticeDraft = {
        selectedConditionId: draft.selectedConditionId,
        snack: draft.snack,
        selectedStoolStatus: draft.selectedStoolStatus,
        stoolMemo: draft.stoolMemo,
        notice: pendingTemplate ?? draft.notice,
      };
      setSelectedConditionId(nextDraft.selectedConditionId);
      setSnack(nextDraft.snack);
      setSelectedStoolStatus(nextDraft.selectedStoolStatus);
      setStoolMemo(nextDraft.stoolMemo);
      setNotice(nextDraft.notice);
      // 템플릿 적용분은 미저장 변경으로 취급 — baseline은 로컬 draft(임시저장본)
      persistedDraftRef.current = draft;
    } else if (pendingTemplate !== null) {
      const nextDraft: NoticeDraft = {
        selectedConditionId: normalizeConditionOptionId(attendanceRecord.condition),
        snack: attendanceRecord.snack,
        selectedStoolStatus: normalizeNoticeWriteStoolStatus(attendanceRecord.poop),
        stoolMemo: attendanceRecord.poopMemo,
        notice: pendingTemplate,
      };
      setSelectedConditionId(nextDraft.selectedConditionId);
      setSnack(nextDraft.snack);
      setSelectedStoolStatus(nextDraft.selectedStoolStatus);
      setStoolMemo(nextDraft.stoolMemo);
      setNotice(nextDraft.notice);
      persistedDraftRef.current = {
        ...nextDraft,
        notice: attendanceRecord.note,
      };
    } else {
      const nextDraft: NoticeDraft = {
        selectedConditionId: normalizeConditionOptionId(attendanceRecord.condition),
        snack: attendanceRecord.snack,
        selectedStoolStatus: normalizeNoticeWriteStoolStatus(attendanceRecord.poop),
        stoolMemo: attendanceRecord.poopMemo,
        notice: attendanceRecord.note,
      };
      setSelectedConditionId(nextDraft.selectedConditionId);
      setSnack(nextDraft.snack);
      setSelectedStoolStatus(nextDraft.selectedStoolStatus);
      setStoolMemo(nextDraft.stoolMemo);
      setNotice(nextDraft.notice);
      persistedDraftRef.current = nextDraft;
    }
  }

  const dogName = pet?.name ?? student?.dogName ?? '';
  const guardianName =
    currentTodayItem?.guardianName || student?.guardianName?.trim() || petGuardian?.name?.trim() || '';
  const profileImageUrl = pet?.profileImageUrl ?? student?.profileImageUrl ?? undefined;
  const genderIcon = pet?.gender === 'MALE' ? 'Male' : 'Female';
  const petSummary = [
    pet?.breed?.trim(),
    typeof pet?.weightKg === 'number' ? `${pet.weightKg}kg` : '',
    formatAge(pet?.birthYear),
  ]
    .filter(Boolean)
    .join(' ∙ ');
  const hasAnyContent =
    selectedConditionId !== null ||
    snack.trim().length > 0 ||
    selectedStoolStatus !== null ||
    stoolMemo.trim().length > 0 ||
    notice.trim().length > 0;
  const isSubmitting =
    draftMutation.isPending ||
    sendMutation.isPending ||
    reserveMutation.isPending ||
    cancelScheduleMutation.isPending;
  const { data: snackItems = [] } = useAttendanceSnacksQuery({ enabled: Boolean(userId) });
  const { deleteMutation: deleteSnackMutation } = useAttendanceSnackMutation();

  const buildPayload = () => {
    if (!noticeId) throw new Error('petId가 없습니다.');

    return buildAttendanceRecordPayload({
      petId: noticeId,
      date: noticeWriteDate.dateKey,
      condition: selectedConditionId,
      snack,
      poop: selectedStoolStatus,
      poopMemo: stoolMemo,
      note: notice,
    });
  };

  const currentDraft: NoticeDraft = {
    selectedConditionId,
    snack,
    selectedStoolStatus,
    stoolMemo,
    notice,
  };
  draftRef.current = currentDraft;

  const returnToOwnerDailyTodayAttendance = useCallback(async () => {
    // Stack/Tab WebView sessionStorage 분리 → localStorage로 Tab과 공유
    safeLocalStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'today-attendance');
    safeSessionStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'today-attendance');
    const query = { tab: 'today-attendance' };

    // navigateToTab만 하면 발송 후 Stack reset으로 Tabs가 remount된 뒤
    // reset으로 Tabs(OwnerDaily)+query를 명시함.
    await reset(route.owner.daily.root, query);
  }, [reset]);

  const goToAttendanceList = useCallback(async () => {
    safeLocalStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'attendance-list');
    safeSessionStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'attendance-list');
    await reset(route.owner.daily.root, { tab: 'attendance-list' });
  }, [reset]);

  const openFollowUp = async (requestId: number, kind: 'sent' | 'scheduled', timeLabel?: string) => {
    // 체험 중에는 이어쓰기 안내 대신 체험의 `다음` 안내가 뜬다.
    if (!noticeId || isDemoModeActive() || requestId !== followUpRequestRef.current) return;

    let items = todayAttendance?.items ?? [];
    try {
      const response = await getAttendanceCheckinoutToday({ date: noticeWriteDate.dateKey });
      items = toAttendanceCheckinoutToday(response.data).items;
    } catch {
      // 목록을 다시 못 받으면 작성 화면에 있던 오늘 등원 목록으로 남은 원생을 판단한다.
    }

    if (requestId !== followUpRequestRef.current) return;

    const remaining = items.filter((item) => isOpenNoticeTarget(item) && item.petId !== noticeId);
    const currentIndex = items.findIndex((item) => item.petId === noticeId);
    const nextDog =
      remaining.find((item) => items.findIndex((candidate) => candidate.petId === item.petId) > currentIndex) ??
      remaining[0];
    if (!nextDog) {
      // 앱은 reset으로 작성 WebView가 닫히므로, 토스트는 일과 등원목록이 이어서 띄운다.
      safeLocalStorage.set(STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST, noticeWriteDate.dateKey);
      void goToAttendanceList();
      return;
    }
    setFollowUp({
      kind,
      timeLabel,
      remainingCount: remaining.length,
      nextPetId: nextDog.petId,
      nextName: nextDog.name,
      nextImageUrl: nextDog.profileImageUrl,
    });
  };

  const openExpiredDialog = useCallback(() => {
    openExpiredNoticeDialog(returnToOwnerDailyTodayAttendance);
  }, [returnToOwnerDailyTodayAttendance]);

  const applyDraft = (draft: NoticeDraft, options?: { asPersisted?: boolean }) => {
    setSelectedConditionId(draft.selectedConditionId);
    setSnack(draft.snack);
    setIsCustomSnack(false);
    setSelectedStoolStatus(draft.selectedStoolStatus);
    setStoolMemo(draft.stoolMemo);
    setNotice(draft.notice);
    if (options?.asPersisted) {
      persistedDraftRef.current = draft;
    }
  };

  const handleBackClick = useCallback(() => {
    if (isSubmitting) return;

    if (isReadOnly || (isScheduled && !isEditingSent)) {
      void goToAttendanceList();
      return;
    }

    const hasUnsavedChanges = !areNoticeDraftsEqual(draftRef.current, persistedDraftRef.current);
    if (!hasUnsavedChanges) {
      returnToOwnerDailyTodayAttendance();
      return;
    }

    if (isExitDialogOpenRef.current) return;
    isExitDialogOpenRef.current = true;

    const confirmCopy = {
      title: ownerDailyNoticeWriteContent.unsavedExitTitle,
      description: ownerDailyNoticeWriteContent.unsavedExitDescription,
      cancelLabel: ownerDailyNoticeWriteContent.unsavedExitCancelLabel,
      confirmLabel: ownerDailyNoticeWriteContent.unsavedExitConfirmLabel,
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status !== 'unavailable') {
        isExitDialogOpenRef.current = false;
        if (result.status === 'resolved' && result.action === 'confirm') {
          returnToOwnerDailyTodayAttendance();
        }
        return;
      }

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={() => {
            isExitDialogOpenRef.current = false;
            close();
          }}
          onConfirm={() => {
            isExitDialogOpenRef.current = false;
            close();
            returnToOwnerDailyTodayAttendance();
          }}
        />
      ));
    });
  }, [goToAttendanceList, isEditingSent, isReadOnly, isScheduled, isSubmitting, returnToOwnerDailyTodayAttendance]);

  useNativeBackHandler(handleBackClick);

  const openTemplatePage = async () => {
    if (!noticeId) return;

    // remount 시 다른 필드 유지를 위해 로컬 draft 저장 (본문만 템플릿으로 교체)
    saveNoticeDraft(noticeId, noticeWriteDate.dateKey, draftRef.current);
    markTemplateRoundTrip(noticeId);

    try {
      const result = await pushForResult<{ content: string }>({
        pathname: route.owner.daily.notice.template.root.replace('[id]', noticeId),
        query: {
          ...(isExpired ? { expired: 'true' } : {}),
        },
      });
      const bridgedContent = result?.content;
      if (typeof bridgedContent === 'string') {
        setNotice(bridgedContent);
        // remount 없이 돌아온 경우 왕복 플래그 + 템플릿 본문 모두 정리해
        // 이후 재진입 시 sessionStorage stale 템플릿이 다시 적용되지 않게 함.
        consumeLoadedNoticeTemplateContent(noticeId);
        consumeTemplateRoundTrip(noticeId);
        return;
      }

      const loadedContent = consumeLoadedNoticeTemplateContent(noticeId);
      if (loadedContent !== null) setNotice(loadedContent);
      consumeTemplateRoundTrip(noticeId);
    } catch {
      const loadedContent = consumeLoadedNoticeTemplateContent(noticeId);
      if (loadedContent !== null) setNotice(loadedContent);
      consumeTemplateRoundTrip(noticeId);
    }
  };

  const handleLoadTemplateClick = async () => {
    if (isReadOnly) return;
    if (isExpired) {
      openExpiredDialog();
      return;
    }
    if (!noticeId) return;

    if (notice.trim().length === 0) {
      await openTemplatePage();
      return;
    }

    const confirmCopy = {
      title: ownerDailyNoticeWriteContent.loadTemplateConfirmTitle,
      description: ownerDailyNoticeWriteContent.loadTemplateConfirmDescription,
      cancelLabel: ownerDailyNoticeWriteContent.loadTemplateConfirmNoLabel,
      confirmLabel: ownerDailyNoticeWriteContent.loadTemplateConfirmYesLabel,
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'pending') return;

      if (result.status === 'resolved') {
        if (result.action === 'confirm') {
          openTemplatePage();
        }
        return;
      }

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={close}
          onConfirm={() => {
            close();
            openTemplatePage();
          }}
        />
      ));
    });
  };

  const saveCurrentDraft = async (successMessage: string) => {
    if (!noticeId || isSubmitting || !canDraftSave) return false;

    try {
      const payload = buildPayload();
      const saved = await draftMutation.mutateAsync(payload);
      saveNoticeDraft(noticeId, noticeWriteDate.dateKey, currentDraft);
      persistedDraftRef.current = currentDraft;
      queryClient.setQueryData(ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey), {
        status: 200,
        code: 'OK',
        message: '',
        data: saved?.data ?? toAttendanceRecordDtoFromPayload(payload, 'DRAFT'),
      });
      void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_SNACKS_QUERY_KEY] });
      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: successMessage,
        title: successMessage,
      });
      return true;
    } catch (error) {
      const blocked = readApiCode(error) === 'ATTENDANCE_RECORD-409-3';
      const message = blocked
        ? ownerDailyNoticeWriteContent.scheduledDraftBlockedToast
        : ownerDailyNoticeWriteContent.draftSaveFailedToast;
      toast({
        icon: 'info',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: message,
        title: message,
      });
      return false;
    }
  };

  const handleDraftSaveClick = async () => {
    if (!noticeId || isSubmitting || !canDraftSave) return;
    if (isExpired) {
      openExpiredDialog();
      return;
    }

    if (!hasAnyContent) {
      const confirmCopy = {
        title: ownerDailyNoticeWriteContent.emptyDraftTitle,
        description: ownerDailyNoticeWriteContent.emptyDraftDescription,
        confirmLabel: ownerDailyNoticeWriteContent.emptyDraftConfirmLabel,
      };
      openConfirmDialog({ ...confirmCopy, showCancelButton: false }).then((result) => {
        if (result.status === 'pending') return;

        if (result.status === 'resolved') {
          return;
        }

        overlay.open(({ isOpen, close }) => (
          <ConfirmDialog
            {...confirmCopy}
            isOpen={isOpen}
            onClose={close}
            onConfirm={() => {
              close();
            }}
          />
        ));
      });
      return;
    }

    await saveCurrentDraft(ownerDailyNoticeWriteContent.draftSavedToast);
  };

  const handleEditClick = () => {
    if (isExpired) {
      openExpiredDialog();
      return;
    }
    setIsEditingSent(true);
    // 템플릿 왕복 remount 시에도 수정 모드 유지
    if (!noticeId) return;
    replace({
      pathname: route.owner.daily.notice.write.root.replace('[id]', noticeId),
      query: {
        mode: 'edit',
        ...(isExpired ? { expired: 'true' } : {}),
      },
    });
  };

  const submitNotice = async () => {
    if (!noticeId || isSubmitting) return;
    const requestId = ++followUpRequestRef.current;
    if (isExpired) {
      openExpiredDialog();
      return;
    }

    const payload = buildPayload();

    let sent;
    try {
      const payloadSignature = JSON.stringify(payload);
      const previousAttempt = sendAttemptRef.current;
      const idempotencyKey =
        previousAttempt?.payloadSignature === payloadSignature ? previousAttempt.idempotencyKey : crypto.randomUUID();

      sendAttemptRef.current = { idempotencyKey, payloadSignature };
      sent = await sendMutation.mutateAsync({ payload, idempotencyKey });
    } catch (error) {
      const code = readApiCode(error);
      if (code === 'ATTENDANCE_RECORD-400-2') {
        reportMissingFields();
        return;
      }
      if (code === 'ATTENDANCE_RECORD-409-2') {
        toast({
          icon: 'info',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeWriteContent.alreadySentToast,
          title: ownerDailyNoticeWriteContent.alreadySentToast,
        });
        void queryClient.invalidateQueries({
          queryKey: ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey),
        });
        return;
      }
      // SENT 수정 실패 시 draft를 저장해도 재진입 시 attendanceRecord(SENT) hydrate가
      // draft 복원을 막고, 임시저장 안내가 실제 복원과 불일치함 → 현재 화면에서 재시도만 유도
      if (!isEditMode) {
        try {
          await draftMutation.mutateAsync(buildPayload());
          saveNoticeDraft(noticeId, noticeWriteDate.dateKey, currentDraft);
        } catch {
          saveNoticeDraft(noticeId, noticeWriteDate.dateKey, currentDraft);
        }
      }

      const confirmCopy = {
        title: ownerDailyNoticeWriteContent.sendFailedTitle,
        description: isEditMode
          ? ownerDailyNoticeWriteContent.editSendFailedDescription
          : ownerDailyNoticeWriteContent.sendFailedDescription,
        cancelLabel: ownerDailyNoticeWriteContent.sendFailedCloseLabel,
        confirmLabel: ownerDailyNoticeWriteContent.sendFailedRetryLabel,
      };
      openConfirmDialog(confirmCopy).then((result) => {
        if (result.status === 'resolved') {
          if (result.action === 'confirm') void submitNotice();
          return;
        }
        if (result.status === 'pending') return;

        overlay.open(({ isOpen, close }) => (
          <ConfirmDialog
            {...confirmCopy}
            isOpen={isOpen}
            onClose={close}
            onConfirm={() => {
              close();
              submitNotice();
            }}
          />
        ));
      });
      return;
    }

    sendAttemptRef.current = null;
    if (isEditMode) {
      trackNotebookUpdated({});
    } else {
      trackNotebookSent({
        pet_id: resolvedPetId,
        service_date: noticeWriteDate.dateKey,
      });
    }

    clearNoticeDraft(noticeId, noticeWriteDate.dateKey);
    void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_SNACKS_QUERY_KEY] });
    queryClient.setQueryData(ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey), {
      status: 200,
      code: 'OK',
      message: '',
      data: sent?.data ?? toAttendanceRecordDtoFromPayload(payload, 'SENT'),
    });
    setIsEditingSent(false);
    if (isEditMode) {
      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: ownerDailyNoticeWriteContent.editSentToast,
        title: ownerDailyNoticeWriteContent.editSentToast,
      });
      return;
    }
    void openFollowUp(requestId, 'sent');
  };

  const reportMissingFields = () => {
    const noticeMissing = notice.trim().length === 0;
    const conditionMissing = selectedConditionId === null;
    setIsNoticeMissing(noticeMissing);
    setIsConditionMissing(conditionMissing);
    if (!noticeMissing && !conditionMissing) return false;
    toast({
      icon: 'info',
      shape: 'rounded',
      position: 'bottom',
      title: ownerDailyNoticeWriteContent.requiredToast,
      nativeTitle: ownerDailyNoticeWriteContent.requiredToast,
    });
    (noticeMissing ? noticeSectionRef : conditionSectionRef).current?.scrollIntoView({ block: 'center' });
    return true;
  };

  const handleDogSelect = async (petId: string) => {
    setIsDogMenuOpen(false);
    if (petId === noticeId) return;
    const hasUnsavedChanges = !areNoticeDraftsEqual(currentDraft, persistedDraftRef.current);
    const navigate = () => {
      replace({ pathname: route.owner.daily.notice.write.root.replace('[id]', petId) });
    };
    if (isScheduled && hasUnsavedChanges && hasAnyContent) {
      const minutes = toScheduleMinutes(scheduledAt);
      if (minutes == null) return;
      try {
        await reserveMutation.mutateAsync({ payload: buildPayload(), scheduledTime: toScheduleTime(minutes) });
        void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY] });
        navigate();
      } catch {
        toast({
          icon: 'info',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
          title: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
        });
      }
      return;
    }
    if (hasUnsavedChanges && hasAnyContent && canDraftSave) {
      const snapshot = currentDraft;
      const dogName = pet?.name?.trim() || '강아지';
      const saved = await saveCurrentDraft(
        ownerDailyNoticeWriteContent.dogDraftSavedToast.replace('{name}', dogName)
      );
      if (saved && areNoticeDraftsEqual(snapshot, persistedDraftRef.current)) navigate();
      return;
    }
    if (hasSentRecord && hasUnsavedChanges) {
      if (isExitDialogOpenRef.current) return;
      isExitDialogOpenRef.current = true;
      const confirmCopy = {
        title: ownerDailyNoticeWriteContent.unsavedExitTitle,
        description: ownerDailyNoticeWriteContent.unsavedExitDescription,
        cancelLabel: ownerDailyNoticeWriteContent.unsavedExitCancelLabel,
        confirmLabel: ownerDailyNoticeWriteContent.unsavedExitConfirmLabel,
      };
      openConfirmDialog(confirmCopy).then((result) => {
        if (result.status !== 'unavailable') {
          isExitDialogOpenRef.current = false;
          if (result.status === 'resolved' && result.action === 'confirm') navigate();
          return;
        }
        overlay.open(({ isOpen, close }) => (
          <ConfirmDialog
            {...confirmCopy}
            isOpen={isOpen}
            onClose={() => {
              isExitDialogOpenRef.current = false;
              close();
            }}
            onConfirm={() => {
              isExitDialogOpenRef.current = false;
              close();
              navigate();
            }}
          />
        ));
      });
      return;
    }
    navigate();
  };

  const handleScheduleClick = () => {
    if (isReadOnly || isSubmitting) return;
    if (isExpired) {
      openExpiredDialog();
      return;
    }
    if (hasSentRecord || reportMissingFields()) return;
    setScheduleMode('create');
    setScheduleSession((session) => session + 1);
    setIsScheduleOpen(true);
  };

  const handleScheduleConfirm = async (minutes: number) => {
    if (!noticeId || isSubmitting || hasSentRecord) return;
    const requestId = ++followUpRequestRef.current;
    const timeLabel = formatScheduleClock(minutes);
    const scheduledTime = toScheduleTime(minutes);
    try {
      const payload = buildPayload();
      const saved = await reserveMutation.mutateAsync({ payload, scheduledTime });
      saveNoticeDraft(noticeId, noticeWriteDate.dateKey, currentDraft);
      persistedDraftRef.current = currentDraft;
      queryClient.setQueryData(ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey), {
        status: 200,
        code: 'OK',
        message: '',
        data: saved?.data ?? toAttendanceRecordDtoFromPayload(payload, 'SCHEDULED', scheduledTime),
      });
      void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_SNACKS_QUERY_KEY] });
    } catch (error) {
      if (readApiCode(error) === 'ATTENDANCE_RECORD-409-2') {
        toast({
          icon: 'info',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeWriteContent.alreadySentToast,
          title: ownerDailyNoticeWriteContent.alreadySentToast,
        });
        void queryClient.invalidateQueries({
          queryKey: ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey),
        });
        setIsScheduleOpen(false);
        return;
      }
      toast({
        icon: 'info',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
        title: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
      });
      return;
    }
    setIsScheduleOpen(false);
    if (scheduleMode === 'change') {
      const changedToast = ownerDailyNoticeWriteContent.scheduleChangedToast.replace('{time}', timeLabel);
      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: changedToast,
        title: changedToast,
      });
      return;
    }
    void openFollowUp(requestId, 'scheduled', timeLabel);
  };

  const handleChangeScheduleClick = () => {
    setScheduleMode('change');
    setScheduleSession((session) => session + 1);
    setIsScheduleOpen(true);
  };

  const handleCancelScheduleClick = () => {
    if (!noticeId || isSubmitting) return;
    const confirmCopy = {
      title: ownerDailyNoticeWriteContent.scheduleCancelTitle,
      description: ownerDailyNoticeWriteContent.scheduleCancelDescription,
      cancelLabel: ownerDailyNoticeWriteContent.sendConfirmCloseLabel,
      confirmLabel: ownerDailyNoticeWriteContent.scheduleCancelLabel,
    };
    const cancelSchedule = async () => {
      try {
        const saved = await cancelScheduleMutation.mutateAsync({
          petId: noticeId,
          date: noticeWriteDate.dateKey,
        });
        queryClient.setQueryData(ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey), {
          status: 200,
          code: 'OK',
          message: '',
          data: saved?.data ?? toAttendanceRecordDtoFromPayload(buildPayload(), 'DRAFT'),
        });
        queryClient.setQueriesData<Awaited<ReturnType<typeof getAttendanceCheckinoutToday>>>(
          { queryKey: [OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY, userId, noticeWriteDate.dateKey] },
          (cached) => (cached?.data ? { ...cached, data: clearCanceledSchedule(cached.data, noticeId) } : cached)
        );
        void queryClient.invalidateQueries({ queryKey: [OWNER_ATTENDANCE_CHECKINOUT_TODAY_QUERY_KEY] });
        setIsEditingSent(true);
        toast({
          type: 'success',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeWriteContent.scheduleCanceledToast,
          title: ownerDailyNoticeWriteContent.scheduleCanceledToast,
        });
      } catch (error) {
        if (readApiCode(error) === 'ATTENDANCE_RECORD-409-2') {
          toast({
            icon: 'info',
            shape: 'rounded',
            position: 'bottom',
            nativeTitle: ownerDailyNoticeWriteContent.alreadySentToast,
            title: ownerDailyNoticeWriteContent.alreadySentToast,
          });
          void queryClient.invalidateQueries({
            queryKey: ownerAttendanceRecordQueryKey(noticeId, noticeWriteDate.dateKey),
          });
          return;
        }
        toast({
          icon: 'info',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
          title: ownerDailyNoticeWriteContent.scheduleSaveFailedToast,
        });
      }
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'resolved') {
        if (result.action === 'confirm') cancelSchedule();
        return;
      }
      if (result.status === 'pending') return;
      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={close}
          onConfirm={() => {
            close();
            cancelSchedule();
          }}
        />
      ));
    });
  };

  const handleSendClick = () => {
    if (isReadOnly || isSubmitting) return;
    if (isExpired) {
      openExpiredDialog();
      return;
    }
    if (reportMissingFields()) return;

    const missingOptionLabels = [snack.trim() ? '' : '간식', selectedStoolStatus ? '' : '배변'].filter(Boolean);
    const confirmCopy = {
      title: isEditMode
        ? ownerDailyNoticeWriteContent.editSendConfirmTitle
        : ownerDailyNoticeWriteContent.sendConfirmTitle,
      description: isEditMode
        ? ownerDailyNoticeWriteContent.editSendConfirmDescription
        : missingOptionLabels.length > 0
          ? `${missingOptionLabels.join(', ')} 항목을 입력하지 않았어요.\n이대로 보낼까요?`
          : ownerDailyNoticeWriteContent.sendConfirmDescription,
      cancelLabel: ownerDailyNoticeWriteContent.sendConfirmCloseLabel,
      confirmLabel: ownerDailyNoticeWriteContent.sendConfirmActionLabel,
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'resolved') {
        if (result.action === 'confirm') void submitNotice();
        return;
      }
      if (result.status === 'pending') return;

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={close}
          onConfirm={() => {
            close();
            submitNotice();
          }}
        />
      ));
    });
  };

  useEffect(() => {
    if (!noticeId || hasOpenedEntryDialogRef.current) return;
    if (attendanceRecord === undefined) return;

    hasOpenedEntryDialogRef.current = true;

    if (isExpired) {
      openExpiredDialog();
      return;
    }

    const isTemplateRoundTrip = consumeTemplateRoundTrip(noticeId);
    const loadedTemplateContent = consumeLoadedNoticeTemplateContent(noticeId);

    if (isTemplateRoundTrip || loadedTemplateContent !== null) {
      const draft = loadNoticeDraft(noticeId, noticeWriteDate.dateKey);
      if (draft) {
        const nextDraft: NoticeDraft = {
          ...draft,
          notice: loadedTemplateContent ?? draft.notice,
        };
        applyDraft(nextDraft);
        // 로컬 임시저장본은 baseline, 템플릿으로 바뀐 본문만 dirty
        persistedDraftRef.current = draft;
      } else if (loadedTemplateContent !== null) {
        setNotice(loadedTemplateContent);
      }
      if (attendanceRecord?.status === 'SENT') {
        setIsEditingSent(true);
      }
      return;
    }

    if (attendanceRecord) return;

    const draft = loadNoticeDraft(noticeId, noticeWriteDate.dateKey);
    // 템플릿 화면을 열기만 하고 아무것도 선택하지 않고 나온 경우, openTemplatePage가
    // 왕복 대비로 저장해둔 빈 draft가 그대로 남아있을 수 있다. 실제 내용이 없으면
    // "작성하던 알림장이 있어요" 안내를 띄우지 않는다.
    if (!draft || areNoticeDraftsEqual(draft, EMPTY_NOTICE_DRAFT)) return;
    applyDraft(draft, { asPersisted: true });
  }, [attendanceRecord, isExpired, noticeId, noticeWriteDate.dateKey, openExpiredDialog]);

  const otherDogs = (todayAttendance?.items ?? []).filter(
    (item) =>
      item.petId !== noticeId && !item.disconnected && (item.status === 'CHECKED_IN' || item.status === 'CHECKED_OUT')
  );
  const savedSnackNames = snackItems.map((item) => item.name);
  const showCustomSnack = isCustomSnack || (snack.trim().length > 0 && !savedSnackNames.includes(snack.trim()));
  const scheduleClock = isScheduled ? toScheduleClockLabel(scheduledAt) : null;
  const scheduledMinutes = isScheduled ? toScheduleMinutes(scheduledAt) : null;
  const showManagedView = (hasSentRecord || isScheduled) && !isEditingSent;
  const conditionChipLabel =
    CONDITION_OPTIONS.find((option) => option.id === selectedConditionId)?.label ??
    (attendanceRecord?.condition ? CONDITION_LABELS[attendanceRecord.condition] : '');
  const summaryChips = (
    [
      ['컨디션', conditionChipLabel],
      ['간식', snack.trim()],
      ['배변', NOTICE_WRITE_STOOL_OPTIONS.find((option) => option.id === selectedStoolStatus)?.label ?? ''],
    ] as const
  ).filter((chip) => chip[1]);
  const sentBadge = attendanceRecord?.guardianReadAt
    ? ownerDailyNoticeWriteContent.readBadgeLabel
    : attendanceRecord?.sentAt
      ? `${ownerDailyNoticeWriteContent.sentBadgeLabel}: ${attendanceRecord.sentAt}`
      : ownerDailyNoticeWriteContent.sentBadgeLabel;
  const managedBody = (
    <>
      {isScheduled ? (
        <div className='px-4 py-5'>
          <div className='bg-info-light radius-r3 flex flex-col gap-3 px-4 py-3.5'>
            <div className='flex flex-col gap-0.5'>
              {scheduleClock && <p className='body1-bold text-info'>오늘 {scheduleClock}에 보낼 예정이에요</p>}
              <p className='body2-regular text-text-secondary'>{ownerDailyNoticeWriteContent.scheduleBannerHelp}</p>
            </div>
            <div className='flex gap-2'>
              <button
                type='button'
                className='caption1-semibold border-line-400 bg-fill-secondary-0 text-text-secondary radius-r2 active:bg-fill-secondary-100 flex h-[34px] min-w-0 flex-1 items-center justify-center border px-3'
                onClick={handleChangeScheduleClick}
              >
                {ownerDailyNoticeWriteContent.scheduleChangeLabel}
              </button>
              <button
                type='button'
                className='caption1-semibold border-line-400 bg-fill-secondary-0 text-text-secondary radius-r2 active:bg-fill-secondary-100 flex h-[34px] min-w-0 flex-1 items-center justify-center border px-3'
                onClick={handleCancelScheduleClick}
              >
                {ownerDailyNoticeWriteContent.scheduleCancelLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className={`flex flex-col pb-5 ${isScheduled ? '' : 'pt-5'}`}>
        <div className='flex items-start gap-3 px-4 py-3'>
          <DogProfileAvatar name={dogName || '강아지'} imageUrl={profileImageUrl} className='size-[52px] border-0' />
          <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
            <p className='text-text-primary h-7 text-[18px] leading-[26px] font-semibold tracking-[-0.18px]'>
              {dogName || '강아지'}
            </p>
            {guardianName ? (
              <p className='caption1-semibold text-primitive-neutral-500'>
                {guardianName} {ownerDailyNoticeWriteContent.guardianLabel}
              </p>
            ) : null}
          </div>
          {hasSentRecord ? (
            <p className='caption1-regular text-text-secondary shrink-0 px-1 py-[3px]'>{sentBadge}</p>
          ) : null}
        </div>
        <div className='flex flex-col gap-2 px-4'>
          {notice.trim() ? (
            <div className='bg-bg-100 radius-r2 w-full px-4 py-4'>
              <p className='body2-regular text-text-primary [overflow-wrap:anywhere] whitespace-pre-wrap'>{notice}</p>
            </div>
          ) : null}
          {summaryChips.length > 0 ? (
            <div className='flex flex-wrap gap-2'>
              {summaryChips.map(([label, value]) => (
                <span
                  key={label}
                  className='border-line-200 bg-bg-0 radius-r2 caption1-semibold flex h-6 max-w-full items-center gap-1 border px-2'
                >
                  <span className='text-text-caption shrink-0'>{label}</span>
                  <span className='text-text-secondary [overflow-wrap:anywhere]'>{value}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );

  return (
    <div data-demo-allowed className='bg-bg-0 relative flex min-h-0 flex-1 flex-col'>
      <ActionLoadingOverlay isPending={isSubmitting} />
      <Header>
        <Header.LeftSection>
          <Header.BackButton onClick={handleBackClick} />
        </Header.LeftSection>
        <Header.Title>{showManagedView ? noticeWriteDate.viewTitle : noticeWriteDate.title}</Header.Title>
        <Header.RightSection>
          {showManagedView ? (
            isExpired ? null : (
              <button
                type='button'
                className='body1-bold text-primitive-neutral-500'
                data-demo-blocked
                onClick={handleEditClick}
              >
                {ownerDailyNoticeWriteContent.editButtonLabel}
              </button>
            )
          ) : canDraftSave ? (
            <button
              type='button'
              className='body1-bold text-text-tertiary disabled:opacity-50'
              disabled={isSubmitting}
              onClick={handleDraftSaveClick}
            >
              {ownerDailyNoticeWriteContent.draftSaveLabel}
            </button>
          ) : null}
        </Header.RightSection>
      </Header>

      <div className='relative flex min-h-0 flex-1 flex-col overflow-hidden'>
        {showManagedView ? (
          hasSentRecord && attendanceRecord?.id && userId ? (
            <OwnerComments
              pinInput
              userId={userId}
              recordId={attendanceRecord.id}
              read={!!attendanceRecord.guardianReadAt}
            >
              {managedBody}
            </OwnerComments>
          ) : (
            <div className='flex min-h-0 flex-1 flex-col'>
              <div className='min-h-0 flex-1 overflow-y-auto'>
                {managedBody}
                <section aria-label='댓글' className='border-line-100 flex flex-col gap-[18px] border-t-8 px-4 py-5'>
                  <h2 className='body2-bold text-text-primary'>댓글</h2>
                  <div className='flex flex-col items-center gap-1 px-4 py-5 text-center'>
                    <p className='body1-bold text-text-primary'>아직 남긴 댓글이 없어요</p>
                    <p className='body2-regular text-primitive-neutral-500'>첫 댓글을 남겨보세요.</p>
                  </div>
                </section>
              </div>
              <form className='border-line-150 bg-bg-0 flex shrink-0 items-center gap-2 border-t px-4 pt-5 pb-[calc(1.25rem+max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px)))]'>
                <textarea
                  disabled
                  aria-label='댓글 달기'
                  placeholder='댓글 달기...'
                  rows={1}
                  className='body2-semibold placeholder:text-text-tertiary h-11 min-w-0 flex-1 resize-none rounded-[22px] bg-[#f7f7f8] px-4 py-3'
                />
                <button
                  type='button'
                  disabled
                  aria-label='댓글 보내기'
                  className='bg-fill-primary-500 flex size-11 shrink-0 items-center justify-center rounded-full'
                >
                  <Image src='/images/notice-comment-up.svg' width={22} height={22} alt='' unoptimized />
                </button>
              </form>
            </div>
          )
        ) : null}
        {showManagedView ? null : (
          <div className='flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto px-4 py-5'>
            <div className='flex flex-col gap-2'>
              <p className='body2-bold text-text-primary'>{noticeWriteDate.label}</p>
              {isReadOnly ? (
                <div className='flex items-start gap-2'>
                  <DogProfileAvatar name={dogName || '강아지'} imageUrl={profileImageUrl} />
                  <div className='flex min-w-0 flex-1 flex-col gap-1'>
                    <div className='flex items-center gap-1'>
                      <p className='body1-extrabold text-text-primary'>{dogName}</p>
                      {pet?.gender ? <Icon icon={genderIcon} className='text-text-primary size-4' /> : null}
                    </div>
                    {petSummary ? <p className='body1-medium text-text-secondary'>{petSummary}</p> : null}
                    {guardianName ? (
                      <p className='body1-medium text-text-secondary'>
                        {guardianName} {ownerDailyNoticeWriteContent.guardianLabel}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <button
                  type='button'
                  className={`radius-r3 flex w-full items-center gap-2 border bg-white p-4 text-left ${
                    isDogMenuOpen ? 'border-line-700' : 'border-line-200'
                  }`}
                  aria-expanded={isDogMenuOpen}
                  onClick={() => {
                    setIsDogMenuOpen((open) => !open);
                    setIsSnackMenuOpen(false);
                  }}
                >
                  <span className='body1-bold text-text-primary shrink-0'>{dogName || '강아지'}</span>
                  <span className='body1-regular text-text-tertiary min-w-0 flex-1 truncate'>
                    {guardianName ? `${guardianName} ${ownerDailyNoticeWriteContent.guardianLabel}` : ''}
                  </span>
                  <Icon
                    icon='ChevronBottom'
                    className={`text-text-tertiary size-5 ${isDogMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
              {isDogMenuOpen && !isReadOnly ? (
                <div className='border-line-700 radius-r3 overflow-hidden border bg-white shadow-[0px_0px_20px_0px_#0000001f]'>
                  {otherDogs.length === 0 ? (
                    <p className='body1-regular text-text-tertiary px-4 py-3.5'>
                      {ownerDailyNoticeWriteContent.emptyDogOption}
                    </p>
                  ) : (
                    otherDogs.map((item) => {
                      const guardian = item.guardianName || findOwnerMemberByPetId(members, item.petId)?.guardianName;
                      return (
                        <button
                          key={item.petId}
                          type='button'
                          className='border-line-100 flex w-full items-center gap-1.5 border-b px-4 py-3.5 text-left last:border-b-0'
                          onClick={() => handleDogSelect(item.petId)}
                        >
                          <span className='body1-regular text-text-primary'>{item.name}</span>
                          {guardian ? (
                            <span className='body2-regular text-text-tertiary'>{guardian} 보호자</span>
                          ) : null}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>

            <section ref={noticeSectionRef} className='flex flex-col gap-2'>
              <div className='flex items-center justify-between gap-2'>
                <h2 className='body2-bold text-text-primary flex items-center gap-0.5'>
                  {ownerDailyNoticeWriteContent.noticeSectionLabel}
                  <span className='text-text-accent'>*</span>
                  {isNoticeMissing ? (
                    <span className='body2-regular text-error ml-1'>
                      {ownerDailyNoticeWriteContent.requiredFieldHint}
                    </span>
                  ) : null}
                </h2>
                {!isReadOnly ? (
                  <ActionButton
                    type='button'
                    variant='secondaryLine'
                    size='small'
                    className='caption2-semibold h-auto w-auto shrink-0 px-3 py-2'
                    data-demo-blocked
                    onClick={handleLoadTemplateClick}
                  >
                    {ownerDailyNoticeWriteContent.loadTemplateLabel}
                  </ActionButton>
                ) : null}
              </div>
              <NoticeMemoTextarea
                value={notice}
                maxLength={ownerDailyNoticeWriteContent.noticeMaxLength}
                placeholder={isReadOnly ? '' : ownerDailyNoticeWriteContent.noticePlaceholder}
                onChange={(value) => {
                  setNotice(value);
                  if (value.trim()) setIsNoticeMissing(false);
                }}
                readOnly={isReadOnly}
              />
              {!isReadOnly && (
                <p className='caption1-regular text-text-caption'>{ownerDailyNoticeWriteContent.noticeAiDisclosure}</p>
              )}
            </section>

            <section ref={conditionSectionRef} className='flex flex-col gap-2'>
              <h2 className='body2-bold text-text-primary flex items-center gap-0.5'>
                {ownerDailyNoticeWriteContent.conditionSectionLabel}
                <span className='text-text-accent'>*</span>
                {isConditionMissing ? (
                  <span className='body2-regular text-error ml-1'>
                    {ownerDailyNoticeWriteContent.requiredSelectHint}
                  </span>
                ) : null}
              </h2>
              <div className='flex flex-wrap gap-2'>
                {CONDITION_OPTIONS.map((option) => {
                  const isSelected = selectedConditionId === option.id;

                  return (
                    <button
                      key={option.id}
                      type='button'
                      aria-pressed={isSelected}
                      disabled={isReadOnly}
                      onClick={() => {
                        setSelectedConditionId((current) => (current === option.id ? null : option.id));
                        setIsConditionMissing(false);
                      }}
                      className={`body2-regular rounded-full border px-3.5 py-2 ${
                        isSelected
                          ? 'border-line-accent bg-fill-primary-50 text-text-accent'
                          : 'border-line-200 text-text-tertiary bg-white'
                      } ${isReadOnly ? 'pointer-events-none' : ''}`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className='flex flex-col gap-2'>
              <h2 className='body2-bold text-text-primary flex items-center gap-0.5'>
                {ownerDailyNoticeWriteContent.snackSectionLabel}
                <span className='caption1-semibold text-text-tertiary'>(선택)</span>
              </h2>
              {isReadOnly ? (
                snack ? (
                  <p className='body1-regular text-text-primary'>{snack}</p>
                ) : null
              ) : (
                <>
                  <button
                    type='button'
                    className={`radius-r3 flex w-full items-center border bg-white p-4 text-left ${
                      isSnackMenuOpen ? 'border-line-700' : 'border-line-200'
                    }`}
                    aria-expanded={isSnackMenuOpen}
                    onClick={() => {
                      setIsSnackMenuOpen((open) => !open);
                      setIsDogMenuOpen(false);
                    }}
                  >
                    <span
                      className={`body1-medium flex-1 ${snack || isCustomSnack ? 'text-text-primary' : 'text-text-tertiary'}`}
                    >
                      {isCustomSnack
                        ? ownerDailyNoticeWriteContent.snackCustomLabel
                        : snack || ownerDailyNoticeWriteContent.snackPlaceholder}
                    </span>
                    <Icon
                      icon='ChevronBottom'
                      className={`text-text-tertiary size-5 ${isSnackMenuOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isSnackMenuOpen ? (
                    <div className='border-line-700 radius-r3 overflow-hidden border bg-white shadow-[0px_0px_20px_0px_#0000001f]'>
                      <button
                        type='button'
                        className='border-line-100 body1-regular text-text-primary w-full border-b px-4 py-3.5 text-left'
                        onClick={() => {
                          setIsCustomSnack(true);
                          setSnack('');
                          setIsSnackMenuOpen(false);
                        }}
                      >
                        {ownerDailyNoticeWriteContent.snackCustomLabel}
                      </button>
                      {snackItems.map((option) => (
                        <div key={option.id} className='border-line-100 flex items-center border-b last:border-b-0'>
                          <button
                            type='button'
                            className='body1-regular text-text-primary min-w-0 flex-1 px-4 py-3.5 text-left'
                            onClick={() => {
                              setIsCustomSnack(false);
                              setSnack(option.name);
                              setIsSnackMenuOpen(false);
                            }}
                          >
                            {option.name}
                          </button>
                          <button
                            type='button'
                            aria-label={`${option.name} 삭제`}
                            className='text-text-tertiary px-4 py-3.5'
                            onClick={() => {
                              deleteSnackMutation.mutate(option.id, {
                                onSuccess: () => {
                                  if (snack !== option.name) return;
                                  setSnack('');
                                  setIsCustomSnack(false);
                                },
                              });
                            }}
                          >
                            <Image src='/images/notice-snack-delete.svg' alt='' width={18} height={18} unoptimized />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {showCustomSnack ? (
                    <ShortMemoTextarea
                      value={snack}
                      maxLength={ownerDailyNoticeWriteContent.snackMaxLength}
                      maxLines={4}
                      showCounter
                      variant='secondary'
                      placeholder={ownerDailyNoticeWriteContent.snackCustomPlaceholder}
                      onChange={(value) => {
                        setIsCustomSnack(true);
                        setSnack(value);
                      }}
                    />
                  ) : null}
                </>
              )}
            </section>

            <section className='flex flex-col gap-4'>
              <div className='flex flex-col gap-2'>
                <h2 className='body2-bold text-text-primary flex items-center gap-0.5'>
                  {ownerDailyNoticeWriteContent.stoolSectionLabel}
                  <span className='caption1-semibold text-text-tertiary'>(선택)</span>
                </h2>
                <div className='flex items-center justify-between'>
                  {NOTICE_WRITE_STOOL_OPTIONS.map((option) => {
                    const isSelected = selectedStoolStatus === option.id;

                    return (
                      <button
                        key={option.id}
                        type='button'
                        aria-pressed={isSelected}
                        aria-label={option.label}
                        disabled={isReadOnly}
                        onClick={() => setSelectedStoolStatus((current) => (current === option.id ? null : option.id))}
                        className={`flex flex-col items-center gap-2 ${isReadOnly ? 'pointer-events-none' : ''}`}
                      >
                        <div className='relative size-[58px] shrink-0 overflow-hidden rounded-lg'>
                          <Image
                            src={isSelected ? option.image : option.defaultImage}
                            alt=''
                            fill
                            className='object-contain'
                            sizes='58px'
                          />
                        </div>
                        <span
                          className={`caption1-semibold text-center whitespace-nowrap ${
                            isSelected ? 'text-text-accent' : 'text-text-tertiary'
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isReadOnly && stoolMemo.trim() ? (
                <ShortMemoTextarea
                  value={stoolMemo}
                  maxLength={ownerDailyNoticeWriteContent.stoolMemoMaxLength}
                  placeholder=''
                  onChange={setStoolMemo}
                  readOnly
                />
              ) : null}
            </section>
            {isReadOnly && attendanceRecord?.id && userId && (
              <OwnerComments
                key={attendanceRecord.id}
                recordId={attendanceRecord.id}
                userId={userId}
                read={!!attendanceRecord.guardianReadAt}
              />
            )}
          </div>
        )}

        {!isReadOnly && !showManagedView ? (
          <BottomCta className='bg-bg-0 flex shrink-0 gap-2 px-4 pt-5'>
            {!hasSentRecord ? (
              <ActionButton
                type='button'
                variant='secondaryLine'
                size='large'
                className='min-w-0 flex-1'
                disabled={isSubmitting}
                data-demo-blocked
                onClick={handleScheduleClick}
              >
                <img src='/images/notice-schedule-send.svg' alt='' width={20} height={20} />
                {ownerDailyNoticeWriteContent.scheduleButtonLabel}
              </ActionButton>
            ) : null}
            <ActionButton
              type='button'
              variant='primaryFill'
              size='large'
              className='min-w-0 flex-1 font-bold'
              disabled={isSubmitting}
              data-tour='send-notice'
              onClick={handleSendClick}
            >
              {ownerDailyNoticeWriteContent.sendButtonLabel}
            </ActionButton>
          </BottomCta>
        ) : null}
      </div>
      <NoticeScheduleSheet
        key={scheduleSession}
        isOpen={isScheduleOpen}
        isPending={isSubmitting}
        title={scheduleMode === 'change' ? ownerDailyNoticeWriteContent.scheduleChangeTitle : undefined}
        initialMinutes={scheduleMode === 'change' ? scheduledMinutes : null}
        onClose={() => setIsScheduleOpen(false)}
        onConfirm={handleScheduleConfirm}
      />
      {followUp ? (
        <NoticeSentFollowUpSheet
          isOpen
          kind={followUp.kind}
          dogName={dogName || '강아지'}
          timeLabel={followUp.timeLabel}
          remainingCount={followUp.remainingCount}
          nextDog={{ name: followUp.nextName, imageUrl: followUp.nextImageUrl }}
          onLater={() => {
            setFollowUp(null);
            goToAttendanceList();
          }}
          onNext={() => {
            const nextPetId = followUp.nextPetId;
            setFollowUp(null);
            replace({ pathname: route.owner.daily.notice.write.root.replace('[id]', nextPetId) });
          }}
          onClose={() => {
            setFollowUp(null);
            goToAttendanceList();
          }}
        />
      ) : null}
    </div>
  );
}

export { OwnerDailyNoticeWritePage };
