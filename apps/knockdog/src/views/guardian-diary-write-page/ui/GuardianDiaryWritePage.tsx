'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { useGuardianDiaryDateQuery } from '@entities/guardian-diary';
import { useDailyWalkMission } from '@entities/walk-mission';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { useGuardianSelectedPetStore } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPetStore';
import { useGuardianCalendarDay } from '@views/guardian-kindergarten-page/model/useGuardianCalendarDay';
import { useNativeBackHandler, useStackNavigation } from '@shared/lib/bridge';
import { formatDateKey, startOfDay } from '@shared/lib/calendar-date';
import { buildDiaryGenerateTarget } from '@shared/lib/diary-write/buildDiaryWriteTarget';
import { getPreviewImage } from '@shared/lib/media';
import { openUnsavedExitDialog } from '@shared/lib/openUnsavedExitDialog';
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
import { uploadDiaryPhotoFiles } from '../lib/uploadDiaryPhotoFile';
import { DiaryNoticeImportSheet } from './DiaryNoticeImportSheet';
import { GuardianDiaryWriteForm } from './GuardianDiaryWriteForm';

function GuardianDiaryWritePage() {
  const searchParams = useSearchParams();
  const { back, push } = useStackNavigation();
  const { selectedPet, pets } = useGuardianSelectedPet();
  const mission = useDailyWalkMission();
  const isFromWalkMission = searchParams.get('from') === 'walk-mission';
  const requestedPetId = searchParams.get('petId');
  const diaryPet = isFromWalkMission
    ? pets.find((pet) => String(pet.id) === requestedPetId)
    : selectedPet;
  const [isMissionExcluded, setIsMissionExcluded] = useState(false);
  const missionPhotoKey = isFromWalkMission ? mission.photoKey : null;
  const importedMission = missionPhotoKey && !isMissionExcluded ? mission.confirmed : null;
  const hasLoadedMissionPhoto = useRef(false);
  const isCreatingRef = useRef(false);
  const [isCreating, setIsCreating] = useState(false);
  const storePetId = useGuardianSelectedPetStore((state) => state.selectedPetId);
  const date = useMemo(() => parseDiaryDate(searchParams.get('date')) ?? startOfDay(new Date()), [searchParams]);
  const dateKey = formatDateKey(date);
  const schoolId = searchParams.get('schoolId');
  const petId = diaryPet?.id ?? requestedPetId;
  const { data: dateStatus } = useGuardianDiaryDateQuery({ petId, date: dateKey });
  const { dailyNotice } = useGuardianCalendarDay({
    selectedDate: date,
    schoolId,
    petId: storePetId,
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
    if (!missionPhotoKey || hasLoadedMissionPhoto.current) return;
    let isCurrent = true;
    void getPreviewImage(missionPhotoKey).then(({ data }) => {
      if (!isCurrent) return;
      if (!data?.preSignedUrl) throw new Error('Missing mission photo');
      const src = data.preSignedUrl;
      hasLoadedMissionPhoto.current = true;
      setPhotos((current) => [{ id: missionPhotoKey, src }, ...current].slice(0, DIARY_PHOTO_LIMIT));
    }).catch(() => {
      if (isCurrent) toast({ title: '미션 인증 사진을 불러오지 못했어요.' });
    });
    return () => {
      isCurrent = false;
    };
  }, [missionPhotoKey]);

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
    if (isFromWalkMission && (!photos.length || (!text.trim() && !(withNotice && noticeBody)))) return;
    setIsImportSheetOpen(false);
    isCreatingRef.current = true;
    try {
      const missionPhoto = photos.find((photo) => photo.id === missionPhotoKey);
      let draftPhotos = photos;
      if (missionPhoto) {
        setIsCreating(true);
        const response = await fetch(missionPhoto.src);
        if (!response.ok) throw new Error('Unable to load mission photo');
        const blob = await response.blob();
        const file = new File([blob], blob.type === 'image/png' ? 'walk-mission.png' : 'walk-mission.jpg', { type: blob.type });
        const { photos: uploaded } = await uploadDiaryPhotoFiles([
          { file, uri: missionPhoto.src, preSignedUrl: missionPhoto.src, key: missionPhoto.id },
        ]);
        if (!uploaded[0]) throw new Error('Unable to attach mission photo');
        const tempKey = uploaded[0].tempKey;
        draftPhotos = photos.map((photo) => photo === missionPhoto ? { ...photo, tempKey } : photo);
      }
      const missionText = importedMission ? `오늘의 산책 미션: ${importedMission[0]}\n${importedMission[1]}` : '';
      const draft = {
        date: dateKey,
        dogName: diaryPet?.name || '강아지',
        petId,
        photos: draftPhotos.map((photo) => photo.src),
        photoKeys: draftPhotos.flatMap((photo) => (photo.tempKey ? [photo.tempKey] : [])),
        text: [text.trim(), missionText].filter(Boolean).join('\n\n'),
        ...(importedMission ? { walkMission: importedMission } : {}),
        attendanceRecordId: withNotice ? (dateStatus?.attendance?.id ?? null) : null,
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
        isTextRequired={!importedNotice}
        importedMission={importedMission}
        onRemoveMission={() => setIsMissionExcluded(true)}
        isSubmitDisabled={isCreating}
        isImportVisible={isDiaryImportVisible({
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
    </>
  );
}

export { GuardianDiaryWritePage };
