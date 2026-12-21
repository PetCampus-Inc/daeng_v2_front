'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import {
  guardianDiaryDateQueryKey,
  guardianDiaryMonthQueryKey,
  postDiaryGeneration,
  postDiarySave,
} from '@entities/guardian-diary';
import { walkMissionKeys } from '@entities/walk-mission';
import { ApiError } from '@shared/api';
import { openConfirmDialog, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { formatDateKey } from '@shared/lib/calendar-date';
import { buildDiaryDetailTarget } from '@shared/lib/diary-write/buildDiaryWriteTarget';
import { parseDiaryGenerateDraft, type DiaryGenerateDraft } from '@shared/lib/diary-write/diaryGenerateDraft';
import { clearDiaryRemoved, saveDiaryHomeReturn, saveDiaryRecord } from '@shared/lib/diary-write/diaryRecord';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';
import { ACTION_SPINNER_DELAY_MS, ActionLoadingOverlay } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

import {
  DIARY_GENERATING_TOAST,
  DIARY_WORD_INTERVAL_MS,
  formatDiaryDateLabel,
  getDiarySaveToast,
  getDiaryDialogCopy,
  revealDiaryText,
  type DiaryGenerateDialog,
  type DiaryGenerateStatus,
} from '../lib/diaryGenerate';
import { GuardianDiaryGenerateForm } from './GuardianDiaryGenerateForm';

function parseGenerateDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date();
  const [yearText, monthText, dayText] = value.split('-');
  return new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
}

function GuardianDiaryGeneratePage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { back, push, getParams } = useStackNavigation();
  const { navigateToTab } = useTabNavigation();
  const [draft, setDraft] = useState<DiaryGenerateDraft | null>(null);
  const hasReadDraftRef = useRef(false);
  useEffect(() => {
    if (hasReadDraftRef.current) return;
    hasReadDraftRef.current = true;
    const params = getParams<{ draft?: unknown }>();
    const nextDraft = parseDiaryGenerateDraft(params?.draft);
    setDraft(nextDraft);
    if (!nextDraft) setStatus('error');
  }, [getParams]);
  const date = useMemo(
    () => parseGenerateDate(searchParams.get('date') ?? draft?.date ?? null),
    [draft?.date, searchParams]
  );
  const photos = draft?.photos ?? [];
  const dogName = draft?.dogName || '강아지';
  const forcedError = searchParams.get('result') === 'error';
  const [status, setStatus] = useState<DiaryGenerateStatus>(forcedError ? 'error' : 'generating');
  const [runId, setRunId] = useState(0);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [visibleBody, setVisibleBody] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasTriedLeave, setHasTriedLeave] = useState(false);
  const [dialog, setDialog] = useState<DiaryGenerateDialog | null>(null);
  const generationRef = useRef<{ runId: number; promise: ReturnType<typeof postDiaryGeneration> } | null>(null);
  const isSavingRef = useRef(false);

  useEffect(() => {
    if (status !== 'generating') return;
    const petId = draft?.petId;
    const dateKey = draft?.date ?? formatDateKey(date);
    if (!petId) return;

    let current = generationRef.current;
    if (!current || current.runId !== runId) {
      current = {
        runId,
        promise: postDiaryGeneration({
          petId,
          date: dateKey,
          idempotencyKey: crypto.randomUUID(),
          photoKeys: draft?.photoKeys ?? [],
          text: draft?.text,
          attendanceRecordId: draft?.attendanceRecordId,
          walkMissionId: draft?.walkMissionId,
        }),
      };
      generationRef.current = current;
    }

    let ignore = false;
    current.promise
      .then((generation) => {
        if (ignore) return;
        setGenerationId(generation.id);
        setBody(generation.body);
        setStatus('done');
        void queryClient.invalidateQueries({ queryKey: guardianDiaryDateQueryKey(petId, dateKey) });
        void queryClient.invalidateQueries({ queryKey: walkMissionKeys.all });
        syncWebViewQuery.invalidate(walkMissionKeys.all);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setStatus('error');
        if (!(error instanceof ApiError)) return;
        const code = String(error.code);
        if (code === 'DIARY-400-4') toast({ title: '알림장을 추가하거나 오늘 하루를 입력해 주세요.' });
        if (code === 'DIARY-400-5') toast({ title: '이 날짜에는 산책 미션을 일기 재료로 사용할 수 없어요.' });
      });

    return () => {
      ignore = true;
    };
  }, [date, draft, queryClient, runId, status]);

  useEffect(() => {
    if (status !== 'done' || isEditing || isSaved || !body) return;
    let wordCount = 0;
    const timer = window.setInterval(() => {
      wordCount += 1;
      const nextBody = revealDiaryText(body, wordCount);
      setVisibleBody(nextBody);
      if (nextBody.length >= body.length) window.clearInterval(timer);
    }, DIARY_WORD_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [body, isEditing, isSaved, status]);

  function handleBack() {
    if (status === 'generating') {
      setHasTriedLeave(true);
      toast({
        shape: 'rounded',
        position: 'bottom',
        title: DIARY_GENERATING_TOAST,
        nativeTitle: DIARY_GENERATING_TOAST,
      });
      return;
    }
    if (status === 'done' && !isSaved) {
      openGenerateDialog('leave');
      return;
    }
    void back();
  }

  /** 저장·나가기 확인창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다. */
  function openGenerateDialog(kind: DiaryGenerateDialog) {
    const copy = getDiaryDialogCopy(kind);
    openConfirmDialog({
      title: copy.title,
      description: copy.lines.join('\n'),
      cancelLabel: '계속 작성하기',
      confirmLabel: copy.confirmLabel,
    }).then((result) => {
      if (result.status === 'resolved') {
        if (result.action === 'confirm') {
          if (kind === 'save') handleConfirmSave();
          else handleLeave();
        }
        return;
      }
      if (result.status === 'pending') return;

      setDialog(kind);
    });
  }

  function handleLeave() {
    setDialog(null);
    saveDiaryHomeReturn(formatDateKey(date));
    void navigateToTab('/kindergarten');
  }

  function handleRetry() {
    if (!draft) {
      void back();
      return;
    }
    setGenerationId(null);
    setBody('');
    setVisibleBody('');
    setIsEditing(false);
    setIsSaved(false);
    setHasTriedLeave(false);
    setStatus('generating');
    setRunId((current) => current + 1);
  }

  async function handleConfirmSave() {
    const savedBody = body || visibleBody;
    if (!generationId || isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const detail = await postDiarySave({ generationId, body: savedBody });
      void queryClient.invalidateQueries({ queryKey: walkMissionKeys.all });
      syncWebViewQuery.invalidate(walkMissionKeys.all);
      try {
        clearDiaryRemoved(detail.petId, detail.date);
      } catch {
        // 서버 저장은 끝났고, 삭제 표시 정리만 실패한 경우다.
      }
      const saved = getDiarySaveToast(dogName);
      try {
        saveDiaryRecord({
          dateKey: detail.date,
          petId: detail.petId,
          dogName,
          body: detail.body,
          photos: detail.photos,
        });
      } catch {
        // 서버 저장은 끝났고, 이 화면의 임시 기록만 실패한 경우다.
      }
      setDialog(null);
      setIsEditing(false);
      setIsSaved(true);
      void queryClient.invalidateQueries({ queryKey: guardianDiaryMonthQueryKey(detail.petId) });
      void queryClient.invalidateQueries({ queryKey: ['guardianDiarySummary', detail.petId] });
      syncWebViewQuery.invalidate(['guardianDiarySummary', detail.petId]);
      void queryClient.invalidateQueries({ queryKey: guardianDiaryDateQueryKey(detail.petId, detail.date) });
      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: saved.nativeTitle,
        titleParts: [{ text: saved.name, bold: true }, { text: saved.suffix }],
        title: (
          <>
            <span className='body1-bold text-text-primary-inverse'>{saved.name}</span>
            <span className='text-text-primary-inverse'>{saved.suffix}</span>
          </>
        ),
      });
      await push(
        buildDiaryDetailTarget({
          date,
          schoolId: searchParams.get('schoolId'),
          petId: detail.petId,
          diaryId: detail.id,
        })
      ).catch(() => toast({ title: '저장한 일기 화면을 열지 못했어요.' }));
    } catch {
      toast({
        shape: 'rounded',
        position: 'bottom',
        title: '일기를 저장하지 못했어요. 잠시 후 다시 시도해주세요',
        nativeTitle: '일기를 저장하지 못했어요. 잠시 후 다시 시도해주세요',
      });
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <>
      <GuardianDiaryGenerateForm
        dogName={dogName}
        dateLabel={formatDiaryDateLabel(date)}
        photos={photos}
        status={status}
        hasMissingDraft={status === 'error' && !draft}
        body={isEditing || isSaved ? body : visibleBody}
        isEditing={isEditing}
        isSaved={isSaved}
        hasTriedLeave={hasTriedLeave}
        dialog={dialog}
        onBack={handleBack}
        onRetry={handleRetry}
        onEdit={() => setIsEditing(true)}
        onBodyChange={setBody}
        onSave={() => openGenerateDialog('save')}
        onConfirmSave={() => handleConfirmSave()}
        onKeepWriting={() => setDialog(null)}
        onLeave={handleLeave}
      />
      <ActionLoadingOverlay isPending={isSaving} delayMs={ACTION_SPINNER_DELAY_MS} />
    </>
  );
}

export { GuardianDiaryGeneratePage };
