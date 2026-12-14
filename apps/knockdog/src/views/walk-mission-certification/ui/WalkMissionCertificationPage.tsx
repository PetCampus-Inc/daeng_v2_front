'use client';

import { useEffect, useRef, useState } from 'react';
import { ActionButton } from '@knockdog/ui';

import { getKstDate, postWalkMissionCompletion, useDailyWalkMission } from '@entities/walk-mission';
import { ApiError } from '@shared/api';
import { useNativeBackToClose, useStackNavigation } from '@shared/lib/bridge';
import { useImagePicker, type WebImageAsset } from '@shared/lib/media';
import { useUnsavedBrowserBackGuard } from '@shared/lib/useUnsavedBrowserBackGuard';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { openPhotoPermissionDialog } from '@shared/ui/photo-uploader';
import { toast } from '@shared/ui/toast';

import { getPhotoUploadParams, uploadWalkMissionPhoto, WALK_MISSION_PHOTO_MAX_BYTES } from '../lib/uploadWalkMissionPhoto';

const CERTIFICATION_PROGRESS_MS = 2000;

const WalkMissionCertificationPage = () => {
  const mission = useDailyWalkMission();
  const { back, push } = useStackNavigation();
  const { pickImage } = useImagePicker();
  const [selection, setSelection] = useState<{ walkMissionId: number; asset: WebImageAsset }>();
  const [isPicking, setIsPicking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  const [isPhotoSourceOpen, setIsPhotoSourceOpen] = useState(false);
  const isCertifyingRef = useRef(false);
  const uploadedPhotoRef = useRef<{ walkMissionId: number; photoKey: string } | null>(null);
  const isBusy = isPicking || isUploading;
  const today = mission.data;
  const photo = selection?.walkMissionId === today?.walkMissionId ? selection?.asset : undefined;
  const isComplete = today?.status === 'COMPLETED';
  const confirmedMission = today?.status !== 'NOT_SELECTED' ? today?.mission : null;
  const petId = today?.pets.find((pet) => !pet.hasDiaryToday)?.petId;
  const diaryCaption = today?.diaryBlockedReason === 'ALREADY_WRITTEN'
    ? '오늘 작성된 일기가 이미 있어요.'
    : today?.diaryBlockedReason === 'LIMIT_REACHED'
      ? '오늘 일기를 3번 만들어서 오늘은 더 만들지 못해요.'
      : null;
  const canWriteDiary = Boolean(isComplete && !diaryCaption && petId && today?.walkMissionId && today.photoKey && today.photoUrl);

  const { releaseAndLeave } = useUnsavedBrowserBackGuard(
    (Boolean(photo) || isUploading) && !isComplete,
    () => {
      if (isPhotoSourceOpen) setIsPhotoSourceOpen(false);
      else if (!isBusy) setIsExitDialogOpen((isOpen) => !isOpen);
    },
    { immediate: true }
  );

  const handleBack = () => {
    if (isBusy) return;
    if (photo && !isComplete) setIsExitDialogOpen(true);
    else void back();
  };
  useNativeBackToClose(!isPhotoSourceOpen && (isBusy || Boolean(photo && !isComplete)), () => {
    if (isExitDialogOpen) setIsExitDialogOpen(false);
    else handleBack();
  });

  const handleLeave = () => {
    setIsExitDialogOpen(false);
    releaseAndLeave(() => void back());
  };

  const handleDiaryClick = () => {
    if (!canWriteDiary || !today || !confirmedMission) return;
    void push({
      pathname: '/kindergarten/diary/write',
      query: { date: today.date, petId, from: 'walk-mission' },
      params: {
        walkMission: {
          date: today.date,
          walkMissionId: today.walkMissionId,
          title: confirmedMission.title,
          description: confirmedMission.description,
          photoKey: today.photoKey,
          photoUrl: today.photoUrl,
        },
      },
    }).catch(() => toast({ title: '일기 쓰기 화면을 열지 못했어요.' }));
  };

  const handlePick = async (source: 'camera' | 'library') => {
    if (isBusy || !today?.walkMissionId || today.status !== 'IN_PROGRESS') return;
    const { walkMissionId } = today;
    setIsPhotoSourceOpen(false);
    setIsPicking(true);
    try {
      const selected = await pickImage({
        source,
        skipUpload: true,
        includePreview: true,
        selectionLimit: 1,
        resizeThresholdBytes: WALK_MISSION_PHOTO_MAX_BYTES,
        normalizeToJpeg: true,
      });
      if (selected.cancelled) return;
      const asset = selected.assets?.[0] as WebImageAsset | undefined;
      if (asset && (asset.uri || asset.file) && getPhotoUploadParams(asset)) {
        uploadedPhotoRef.current = null;
        setSelection({ walkMissionId, asset });
      } else {
        if (asset?.uri?.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
        toast({ title: '3MB 이하 JPG 또는 PNG 사진을 선택해 주세요.' });
      }
    } catch (error) {
      if (error === 'NO_PERMISSION_LIBRARY' || error === 'NO_PERMISSION_CAMERA') {
        void openPhotoPermissionDialog().catch(() => undefined);
      } else {
        toast({ title: '선택한 사진을 불러오지 못했어요.' });
      }
    } finally {
      setIsPicking(false);
    }
  };

  useEffect(() => () => {
    if (selection?.asset.uri.startsWith('blob:')) URL.revokeObjectURL(selection.asset.uri);
  }, [selection]);

  const handleCertify = async () => {
    if (!photo || isBusy || isComplete || isCertifyingRef.current || !today?.walkMissionId || today.date !== getKstDate()) return;
    isCertifyingRef.current = true;
    setIsExitDialogOpen(false);
    setIsUploading(true);
    try {
      const progress = new Promise<void>((resolve) => window.setTimeout(resolve, CERTIFICATION_PROGRESS_MS));
      const existing = uploadedPhotoRef.current;
      const photoKey = existing?.walkMissionId === today.walkMissionId ? existing.photoKey : await uploadWalkMissionPhoto(photo);
      uploadedPhotoRef.current = { walkMissionId: today.walkMissionId, photoKey };
      if (today.date !== getKstDate()) throw new Error('Walk mission date changed');
      const [completed] = await Promise.all([postWalkMissionCompletion(photoKey), progress]);
      await mission.applyState(completed);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 409)) {
        uploadedPhotoRef.current = null;
        void mission.refresh();
      }
      toast({ title: '미션을 인증하지 못했어요. 잠시 후 다시 시도해 주세요.' });
    } finally {
      isCertifyingRef.current = false;
      setIsUploading(false);
    }
  };

  const photoActions = (
    <div className='flex flex-wrap justify-center gap-2'>
      <ActionButton
        type='button'
        variant='secondaryLine'
        size='small'
        className='label-semibold border-line-200 text-text-primary h-[42px] rounded-[10px] px-4'
        disabled={isBusy}
        onClick={() => void handlePick('camera')}
      >
        사진 찍기
      </ActionButton>
      <ActionButton
        type='button'
        variant='secondaryLine'
        size='small'
        className='label-semibold border-line-200 text-text-primary h-[42px] rounded-[10px] px-4'
        disabled={isBusy}
        onClick={() => void handlePick('library')}
      >
        앨범에서 선택
      </ActionButton>
    </div>
  );

  return (
    <main className='bg-bg-0 text-text-primary mx-auto flex min-h-0 w-full max-w-120 flex-1 flex-col'>
      <header className='border-line-100 flex h-[66px] shrink-0 items-center gap-1 border-b px-4'>
        <button type='button' aria-label='뒤로가기' className='relative inline-flex after:absolute after:-inset-2.5' onClick={handleBack}>
          <img src='/images/walk-mission-back.svg' alt='' width={24} height={24} />
        </button>
        <h1 className='h2-extrabold'>산책 미션 인증</h1>
      </header>
      {confirmedMission ? (
        <>
          <div className='min-h-0 flex-1 overflow-y-auto'>
            {isComplete ? (
              <section className='flex flex-col gap-8 px-4 pt-5 pb-6 text-center'>
                <div className='flex flex-col items-center gap-2'>
                  <span className='grid size-12 place-items-center'>
                    <img src='/images/walk-mission-complete.svg' alt='' width={40} height={40} />
                  </span>
                  <h2 className='h1-extrabold'>오늘의 미션 수행 완료!</h2>
                  <p className='body1-medium'>미션 내용으로 오늘의 일기를 바로 쓸 수 있어요.</p>
                </div>
                <div className='border-line-200 bg-bg-0 flex flex-col items-center gap-4 rounded-3xl border p-5 shadow-sm'>
                  <div className='flex flex-col gap-1'>
                    <p className='h2-extrabold'>{confirmedMission.title}</p>
                    <p className='body2-regular text-text-secondary'>{confirmedMission.description}</p>
                  </div>
                  <div className='bg-bg-50 h-[220px] w-full overflow-hidden rounded-2xl'>
                    {today?.photoUrl && <img className='size-full object-cover' src={today.photoUrl} alt='미션 인증 사진' />}
                  </div>
                </div>
              </section>
            ) : (
              <section className='flex flex-col gap-5 px-4 pt-5 pb-6'>
                <div className='flex items-center gap-2.5'>
                  <h2 className='body1-bold'>오늘의 산책 미션</h2>
                  <span className='caption1-semibold bg-primitive-orange-50 text-text-accent inline-flex h-6 items-center rounded-lg px-2'>
                    진행 중
                  </span>
                </div>
                <div className='border-line-200 flex flex-col items-center gap-1 rounded-2xl border p-5 text-center'>
                  <p className='h2-extrabold'>{confirmedMission.title}</p>
                  <p className='body2-regular text-text-secondary'>{confirmedMission.description}</p>
                </div>
              </section>
            )}
            {!isComplete && (
              <section className='border-line-100 flex flex-col gap-5 border-t-8 px-4 pt-5 pb-6'>
                <div className='flex flex-col gap-1'>
                  <h2 className='body1-bold'>미션 인증하기</h2>
                  <p className='caption1-regular text-text-secondary leading-[18px]'>사진으로 미션 수행 결과를 판단하진 않아요.</p>
                </div>
                {photo ? (
                  <div className='relative h-[220px] overflow-hidden rounded-2xl'>
                    <img className='size-full object-cover' src={photo.previewUrl || photo.uri} alt='선택한 인증 사진' />
                    <button
                      type='button'
                      className='bg-dim-70 text-text-primary-inverse caption1-semibold absolute top-3 right-3 cursor-pointer rounded-[14px] px-2.5 py-1.5'
                      disabled={isBusy}
                      onClick={() => setIsPhotoSourceOpen(true)}
                    >
                      다시 선택
                    </button>
                  </div>
                ) : (
                  <div className='border-primitive-orange-300 flex min-h-[220px] flex-col items-center justify-center gap-3.5 rounded-2xl border-[1.5px] border-dashed p-4 text-center'>
                    <p className='body2-medium text-text-secondary'>미션을 수행한 사진 1장을 올려 주세요</p>
                    {photoActions}
                  </div>
                )}
              </section>
            )}
          </div>
          {isComplete ? (
            <footer className='bg-bg-0 flex shrink-0 flex-col px-4'>
              <ActionButton type='button' variant='primaryFill' size='large' className='body1-bold mt-4' disabled={!canWriteDiary} onClick={handleDiaryClick}>
                일기 쓰러 가기
              </ActionButton>
              {diaryCaption ? (
                <p className='label-semibold text-text-tertiary px-2 py-3.5 text-center'>{diaryCaption}</p>
              ) : <div className='h-4' />}
            </footer>
          ) : (
            <footer className='bg-bg-0 flex shrink-0 flex-col gap-1 px-4'>
              <ActionButton type='button' variant='primaryFill' size='large' className='body1-bold' disabled={!photo || isBusy} onClick={() => void handleCertify()}>
                {isUploading ? '사진을 등록하는 중' : '인증 완료'}
              </ActionButton>
              <p className='label-semibold text-text-tertiary px-2 py-3.5 text-center'>
                미션과 인증사진으로 강아지의 일기를 쓸 수 있어요
              </p>
            </footer>
          )}
        </>
      ) : mission.isPending ? (
        <DelayedLoadingSpinner isLoading layout='content' />
      ) : (
        <p className='body2-regular text-text-secondary p-4' role='status'>
          {mission.isError ? '오늘의 미션을 불러오지 못했어요.' : '오늘 확정한 산책 미션이 없어요.'}
        </p>
      )}
      <BottomSheet.Root open={isPhotoSourceOpen && !isComplete} onOpenChange={setIsPhotoSourceOpen}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Body aria-describedby={undefined} className='space-y-4 px-4 pb-[calc(16px+var(--bottom-nav-inset,0px))]'>
            <BottomSheet.Handle />
            <BottomSheet.Title className='text-center'>인증 사진 다시 선택</BottomSheet.Title>
            {photoActions}
          </BottomSheet.Body>
        </BottomSheet.Portal>
      </BottomSheet.Root>
      <ConfirmDialog
        isOpen={isExitDialogOpen && !isComplete}
        title='미션 인증이 완료되지 않았어요'
        description={'지금 이 페이지를 나가면 업로드 된 사진은\n저장되지 않아요. 이 사진으로 인증할까요?'}
        cancelLabel='나가기'
        confirmLabel='인증하기'
        onClose={() => setIsExitDialogOpen(false)}
        onCancel={handleLeave}
        onConfirm={() => void handleCertify()}
      />
    </main>
  );
};

export { WalkMissionCertificationPage };
