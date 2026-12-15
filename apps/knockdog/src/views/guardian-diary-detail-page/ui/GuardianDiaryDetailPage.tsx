'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import {
  deleteGuardianDiary,
  guardianDiaryDateQueryKey,
  guardianDiaryDetailQueryKey,
  guardianDiaryMonthQueryKey,
  patchGuardianDiary,
  useGuardianDiaryDateQuery,
  useGuardianDiaryDetailQuery,
  type DiaryDateStatus,
  type DiaryMonthDay,
} from '@entities/guardian-diary';
import { walkMissionKeys } from '@entities/walk-mission';
import { formatDateKey } from '@shared/lib/calendar-date';
import { openConfirmDialog, useNativeBackHandler, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import {
  markDiaryRemoved,
  readDiaryRecord,
  removeDiaryRecord,
  saveDiaryRecord,
} from '@shared/lib/diary-write/diaryRecord';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

import {
  DIARY_DELETE_CANCEL,
  DIARY_DELETE_LINES,
  DIARY_DELETE_TITLE,
  formatDiaryDeleteToast,
  formatDiaryDetailDate,
} from '../lib/diaryDetail';
import { GuardianDiaryDetailForm } from './GuardianDiaryDetailForm';

function parseDetailDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date();
  const [yearText, monthText, dayText] = value.split('-');
  return new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
}

const DIARY_EDIT_FAIL = '일기를 수정하지 못했어요. 잠시 후 다시 시도해주세요';
const DIARY_DELETE_FAIL = '일기를 삭제하지 못했어요. 잠시 후 다시 시도해주세요';

function GuardianDiaryDetailPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const isMutatingRef = useRef(false);
  const { back } = useStackNavigation();
  const { navigateToTab } = useTabNavigation();
  const date = useMemo(() => parseDetailDate(searchParams.get('date')), [searchParams]);
  const dateKey = formatDateKey(date);
  const petId = searchParams.get('petId');
  const diaryIdFromQuery = searchParams.get('diaryId');
  const isFromDiaryTab = searchParams.get('fromDiaryTab') === 'true';
  const { data: dateStatus, isFetching: isDateFetching } = useGuardianDiaryDateQuery({
    petId,
    date: dateKey,
    enabled: !diaryIdFromQuery,
  });
  const diaryId = diaryIdFromQuery || dateStatus?.diary?.id || null;
  const { data: detail, isFetching: isDetailFetching } = useGuardianDiaryDetailQuery({ diaryId });
  const record = useMemo(() => readDiaryRecord(dateKey, petId), [dateKey, petId]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [body, setBody] = useState<string | null>(null);
  const bodyRef = useRef<string | null>(null);
  const shownBody = body ?? detail?.body ?? record?.body ?? '';
  const photos = detail?.photos ?? record?.photos ?? [];

  const openDiaryHome = useCallback(async () => {
    if (isFromDiaryTab && isNativeWebView() && (await back().catch(() => false))) return;

    await navigateToTab('/kindergarten', { diaryReturnDate: dateKey }).catch(() => undefined);
  }, [back, dateKey, isFromDiaryTab, navigateToTab]);

  useNativeBackHandler(openDiaryHome);

  function refreshDiaryQueries(nextPetId: string | null, nextDiaryId: string) {
    void queryClient.invalidateQueries({ queryKey: guardianDiaryDetailQueryKey(nextDiaryId) });
    void queryClient.invalidateQueries({ queryKey: guardianDiaryDateQueryKey(nextPetId, dateKey) });
    void queryClient.invalidateQueries({ queryKey: guardianDiaryMonthQueryKey(nextPetId) });
  }

  /** 삭제 확인창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다. */
  function openDeleteDialog() {
    openConfirmDialog({
      title: DIARY_DELETE_TITLE,
      description: DIARY_DELETE_LINES.join('\n'),
      cancelLabel: DIARY_DELETE_CANCEL,
      confirmLabel: '삭제하기',
    }).then((result) => {
      if (result.status === 'resolved') {
        if (result.action === 'confirm') handleDelete();
        return;
      }
      if (result.status === 'pending') return;

      setIsDeleteOpen(true);
    });
  }

  async function handleDelete() {
    if (isMutatingRef.current) return;
    if (!diaryId) {
      toast({ shape: 'rounded', position: 'bottom', title: DIARY_DELETE_FAIL, nativeTitle: DIARY_DELETE_FAIL });
      return;
    }
    isMutatingRef.current = true;
    try {
      await deleteGuardianDiary(diaryId);
      void queryClient.invalidateQueries({ queryKey: walkMissionKeys.all });
      syncWebViewQuery.invalidate(walkMissionKeys.all);
      try {
        removeDiaryRecord(dateKey, detail?.petId ?? record?.petId ?? petId);
      } catch {
        // 서버 삭제는 끝났고, 이 화면의 임시 기록만 실패한 경우다.
      }
      setIsDeleteOpen(false);
      const removedPetId = detail?.petId ?? petId;
      if (removedPetId) {
        try {
          markDiaryRemoved(removedPetId, dateKey, diaryId);
        } catch {
          // 서버 삭제는 끝났고, 이 화면의 삭제 표시만 실패한 경우다.
        }
        queryClient.setQueriesData<DiaryMonthDay[]>({ queryKey: guardianDiaryMonthQueryKey(removedPetId) }, (days) =>
          days?.filter((day) => day.date !== dateKey)
        );
        queryClient.setQueriesData<DiaryDateStatus>(
          { queryKey: guardianDiaryDateQueryKey(removedPetId, dateKey) },
          (status) => (status ? { ...status, diary: null } : status)
        );
        syncWebViewQuery.invalidate(['guardianDiaryMonth', removedPetId]);
        void queryClient.invalidateQueries({ queryKey: ['guardianDiarySummary', removedPetId] });
        syncWebViewQuery.invalidate(['guardianDiarySummary', removedPetId]);
        syncWebViewQuery.invalidate(['guardianDiaryDate', removedPetId, dateKey]);
      }
      refreshDiaryQueries(removedPetId, diaryId);
      const deleted = formatDiaryDeleteToast(date);
      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: deleted.nativeTitle,
        titleParts: [{ text: deleted.label, bold: true }, { text: deleted.suffix }],
        title: (
          <>
            <span className='body1-bold text-text-primary-inverse'>{deleted.label}</span>
            <span className='text-text-primary-inverse'>{deleted.suffix}</span>
          </>
        ),
      });
      openDiaryHome();
    } catch {
      toast({ shape: 'rounded', position: 'bottom', title: DIARY_DELETE_FAIL, nativeTitle: DIARY_DELETE_FAIL });
    } finally {
      isMutatingRef.current = false;
    }
  }

  function handleEdit() {
    setIsMenuOpen(false);
    bodyRef.current = shownBody;
    setBody(shownBody);
    setIsEditing(true);
  }

  function handleBodyChange(nextBody: string) {
    bodyRef.current = nextBody;
    setBody(nextBody);
  }

  async function handleSaveEdit() {
    const nextBody = bodyRef.current ?? body ?? shownBody;
    if (!nextBody.trim() || isMutatingRef.current) return;
    if (!diaryId) {
      toast({ shape: 'rounded', position: 'bottom', title: DIARY_EDIT_FAIL, nativeTitle: DIARY_EDIT_FAIL });
      return;
    }
    isMutatingRef.current = true;
    try {
      const updated = await patchGuardianDiary(diaryId, nextBody);
      try {
        saveDiaryRecord({
          dateKey: updated.date,
          petId: updated.petId,
          dogName: record?.dogName || '강아지',
          body: updated.body,
          photos: updated.photos,
        });
      } catch {
        // 서버 수정은 끝났고, 이 화면의 임시 기록만 실패한 경우다.
      }
      queryClient.setQueryData<typeof updated>(guardianDiaryDetailQueryKey(diaryId), (previous) => ({
        ...updated,
        walkMission: updated.walkMission === undefined ? previous?.walkMission : updated.walkMission,
      }));
      refreshDiaryQueries(updated.petId, diaryId);
      if (updated.petId) syncWebViewQuery.invalidate(['guardianDiaryDate', updated.petId, dateKey]);
      if (bodyRef.current === nextBody) {
        bodyRef.current = updated.body;
        setBody(updated.body);
        setIsEditing(false);
      }
    } catch {
      toast({ shape: 'rounded', position: 'bottom', title: DIARY_EDIT_FAIL, nativeTitle: DIARY_EDIT_FAIL });
    } finally {
      isMutatingRef.current = false;
    }
  }

  if (!detail && !record && (isDateFetching || isDetailFetching)) {
    return <DelayedLoadingSpinner isLoading layout='content' />;
  }

  return (
    <GuardianDiaryDetailForm
      dateLabel={formatDiaryDetailDate(date)}
      photos={photos}
      body={shownBody}
      walkMission={detail?.walkMission ? [detail.walkMission.title, detail.walkMission.description] : undefined}
      isEditing={isEditing}
      isMenuOpen={isMenuOpen}
      isDeleteOpen={isDeleteOpen}
      onBack={openDiaryHome}
      onMenu={() => setIsMenuOpen((open) => !open)}
      onCloseMenu={() => setIsMenuOpen(false)}
      onEdit={handleEdit}
      onBodyChange={handleBodyChange}
      onSave={handleSaveEdit}
      onAskDelete={() => {
        setIsMenuOpen(false);
        openDeleteDialog();
      }}
      onCancelDelete={() => setIsDeleteOpen(false)}
      onDelete={() => handleDelete()}
    />
  );
}

export { GuardianDiaryDetailPage };
