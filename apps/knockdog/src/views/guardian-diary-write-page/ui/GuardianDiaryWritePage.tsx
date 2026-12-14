'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { useGuardianDiaryDateQuery } from '@entities/guardian-diary';
import { useUserStore } from '@entities/user';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { useGuardianSelectedPetStore } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPetStore';
import { useGuardianCalendarDay } from '@views/guardian-kindergarten-page/model/useGuardianCalendarDay';
import { useNativeBackHandler, useStackNavigation, waitForNavParams } from '@shared/lib/bridge';
import { formatDateKey, startOfDay } from '@shared/lib/calendar-date';
import { buildDiaryGenerateTarget } from '@shared/lib/diary-write/buildDiaryWriteTarget';
import { DIARY_WALK_MISSION_SCHEMA } from '@shared/lib/diary-write/diaryGenerateDraft';
import { openUnsavedExitDialog } from '@shared/lib/openUnsavedExitDialog';
import { ACTION_SPINNER_DELAY_MS, ActionLoadingOverlay } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

import {
  DIARY_PHOTO_LIMIT,
  formatDiaryNoticeDate,
  hasMockArrivedNotice,
  isDiaryImportVisible,
  isDiaryOpenedFromNotice,
  parseDiaryDate,
  type DiaryWritePhoto,
} from '../lib/diaryWriteForm';
import { useDiaryPhotoPick } from '../model/useDiaryPhotoPick';
import { DiaryNoticeImportSheet } from './DiaryNoticeImportSheet';
import { GuardianDiaryWriteForm } from './GuardianDiaryWriteForm';

function GuardianDiaryWritePage() {
  const searchParams = useSearchParams();
  const { back, push, getParams } = useStackNavigation();
  const userId = useUserStore((state) => state.user?.userId);
  const { selectedPet, pets } = useGuardianSelectedPet();
  const isFromWalkMission = searchParams.get('from') === 'walk-mission';
  const transactionId = searchParams.get('_txId');
  const requestedDate = searchParams.get('date');
  const [missionDraft, setMissionDraft] = useState<ReturnType<typeof DIARY_WALK_MISSION_SCHEMA.parse>>();
  const requestedPetId = searchParams.get('petId');
  const diaryPet = isFromWalkMission
    ? pets.find((pet) => String(pet.id) === requestedPetId)
    : selectedPet;
  const [isMissionExcluded, setIsMissionExcluded] = useState(false);
  const importedMission = missionDraft && !isMissionExcluded
    ? [missionDraft.title, missionDraft.description] as const
    : null;
  const isCreatingRef = useRef(false);
  const [isCreating, setIsCreating] = useState(false);
  const storePetId = useGuardianSelectedPetStore((state) => state.selectedPetId);
  const date = useMemo(() => parseDiaryDate(missionDraft?.date ?? searchParams.get('date')) ?? startOfDay(new Date()), [missionDraft?.date, searchParams]);
  const dateKey = formatDateKey(date);
  const schoolId = searchParams.get('schoolId');
  const petId = diaryPet?.id ?? requestedPetId;
  const { data: dateStatus } = useGuardianDiaryDateQuery({ petId, date: dateKey });
  const { dailyNotice } = useGuardianCalendarDay({
    selectedDate: date,
    schoolId,
    petId: isFromWalkMission ? petId : storePetId,
  });
  const opensWithNotice = isDiaryOpenedFromNotice(searchParams.get('from'));
  const hasClearedNoticeRef = useRef(false);
  const [photos, setPhotos] = useState<DiaryWritePhoto[]>([]);
  const [text, setText] = useState('');
  const [isImported, setIsImported] = useState(opensWithNotice);
  const [isImportDismissed, setIsImportDismissed] = useState(false);
  const [isImportSheetOpen, setIsImportSheetOpen] = useState(false);
  const { pickPhotos } = useDiaryPhotoPick(photos, setPhotos);
  const noticeBody = dateStatus?.attendance?.note || dailyNotice?.body;
  const hasNotice = dateStatus ? Boolean(dateStatus.attendance) : hasMockArrivedNotice(date) || Boolean(dailyNotice);

  useEffect(() => {
    if (!isFromWalkMission || !userId) return;
    const storageKey = transactionId ? `walk-mission-writer:${userId}:${transactionId}` : null;
    return waitForNavParams(
      () => {
        const value = getParams<{ walkMission?: unknown }>()?.walkMission;
        if (value != null) return value;
        try {
          return storageKey ? JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') : null;
        } catch {
          return null;
        }
      },
      (value) => {
        const parsed = DIARY_WALK_MISSION_SCHEMA.safeParse(value);
        if (!parsed.success || parsed.data.date !== requestedDate) return;
        const draft = parsed.data;
        try {
          if (storageKey) sessionStorage.setItem(storageKey, JSON.stringify(draft));
        } catch {
          // The mounted editor retains its snapshot in state.
        }
        setMissionDraft(draft);
        setPhotos((current) => {
          if (current.some((photo) => photo.id === draft.photoKey)) return current;
          return [{ id: draft.photoKey, src: draft.photoUrl, tempKey: draft.photoKey }, ...current].slice(0, DIARY_PHOTO_LIMIT);
        });
      }
    );
  }, [getParams, isFromWalkMission, requestedDate, transactionId, userId]);

  useEffect(() => {
    if (!opensWithNotice || hasClearedNoticeRef.current) return;
    setIsImported(true);
  }, [opensWithNotice]);

  const importedNotice = isImported && noticeBody ? { date: formatDiaryNoticeDate(date), body: noticeBody } : null;

  function handleBack() {
    if (isCreatingRef.current) return;
    if (!isFromWalkMission) {
      void back();
      return;
    }
    openUnsavedExitDialog({
      title: '저장하지 않고 나갈까요?',
      description: '입력하신 내용과 사진이 저장되지 않아요.',
      cancelLabel: '계속 작성하기',
      confirmLabel: '나가기',
      onConfirm: () => void back(),
    });
  }
  useNativeBackHandler(handleBack, isFromWalkMission && !isImportSheetOpen);

  function handleRemovePhoto(id: string) {
    const nextPhotos = photos.filter((photo) => photo.id !== id);
    if (nextPhotos.length === photos.length) return;
    setPhotos(nextPhotos);
    if (isFromWalkMission && nextPhotos.length === 0) {
      const title = '사진을 1장 이상 올려야 일기를 쓸 수 있어요';
      toast({
        shape: 'rounded',
        position: 'bottom-above-nav',
        className: 'mx-4 w-[calc(100%-2rem)]',
        icon: 'info',
        nativeTitle: title,
        title: (
          <span className='flex items-center gap-2'>
            <img className='shrink-0' src='/images/walk-mission-diary-info.svg' alt='' width={20} height={20} />
            {title}
          </span>
        ),
      });
    }
  }

  function handleAddPhoto() {
    if (photos.length >= DIARY_PHOTO_LIMIT) return;
    void pickPhotos('library');
  }

  function handleDismissImport() {
    setIsImportDismissed(true);
  }

  function handleRemoveNotice() {
    hasClearedNoticeRef.current = true;
    setIsImported(false);
    handleDismissImport();
  }

  async function handleCreateDiary(includeNotice?: boolean) {
    if (isCreatingRef.current) return;
    const withNotice = includeNotice === true || isImported;
    const attendanceRecordId = withNotice ? (dateStatus?.attendance?.id ?? null) : null;
    if (isFromWalkMission && (!missionDraft || !photos.length || (!text.trim() && !attendanceRecordId))) return;
    setIsImportSheetOpen(false);
    isCreatingRef.current = true;
    setIsCreating(true);
    try {
      const draft = {
        date: dateKey,
        dogName: diaryPet?.name || '강아지',
        petId,
        photos: photos.map((photo) => photo.src),
        photoKeys: photos.flatMap((photo) => (photo.tempKey ? [photo.tempKey] : [])),
        text: text.trim(),
        ...(importedMission ? { walkMissionId: missionDraft?.walkMissionId } : {}),
        attendanceRecordId,
      };
      await push({
        ...buildDiaryGenerateTarget({ date, schoolId, petId }),
        params: { draft },
      });
    } catch {
      toast({
        title: '일기를 만들지 못했어요. 잠시 후 다시 시도해주세요',
        position: 'bottom-above-nav',
      });
    } finally {
      isCreatingRef.current = false;
      setIsCreating(false);
    }
  }

  function handleApplyImport() {
    setIsImportSheetOpen(false);
    setIsImported(true);
  }

  return (
    <>
      <GuardianDiaryWriteForm
        dogName={diaryPet?.name || '강아지'}
        photos={photos}
        text={text}
        isTextRequired={isFromWalkMission ? !(importedNotice && dateStatus?.attendance?.id) : !importedNotice}
        importedMission={importedMission}
        onRemoveMission={() => setIsMissionExcluded(true)}
        isSubmitDisabled={isCreating || (isFromWalkMission && !missionDraft)}
        isImportVisible={!isFromWalkMission && isDiaryImportVisible({
          hasNotice,
          isImported,
          isImportDismissed,
        })}
        importedNotice={importedNotice}
        onAddPhoto={handleAddPhoto}
        onRemovePhoto={handleRemovePhoto}
        onTextChange={setText}
        onDismissImport={handleDismissImport}
        onImportNotice={() => setIsImportSheetOpen(true)}
        onRemoveNotice={handleRemoveNotice}
        onSubmit={handleCreateDiary}
        onBack={handleBack}
      />
      <DiaryNoticeImportSheet
        isOpen={isImportSheetOpen}
        hasPhoto={photos.length > 0}
        date={formatDiaryNoticeDate(date)}
        body={noticeBody}
        onClose={() => setIsImportSheetOpen(false)}
        onAddToDiary={handleApplyImport}
        onCreateDiary={() => handleCreateDiary(true)}
      />
      <ActionLoadingOverlay isPending={isCreating} delayMs={ACTION_SPINNER_DELAY_MS} />
    </>
  );
}

export { GuardianDiaryWritePage };
