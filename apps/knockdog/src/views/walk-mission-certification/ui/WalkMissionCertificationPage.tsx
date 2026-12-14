'use client';

import { useEffect, useState } from 'react';
import { ActionButton } from '@knockdog/ui';

import { useDailyWalkMission } from '@entities/walk-mission';
import { useNativeBackToClose, useStackNavigation } from '@shared/lib/bridge';
import { getPreviewImage, uploadPickedAssets, useImagePicker, type WebImageAsset } from '@shared/lib/media';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { openPhotoPermissionDialog } from '@shared/ui/photo-uploader';
import { toast } from '@shared/ui/toast';

const WalkMissionCertificationPage = () => {
  const mission = useDailyWalkMission();
  const { back } = useStackNavigation();
  const { pickImage } = useImagePicker();
  const [photo, setPhoto] = useState<WebImageAsset>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [isPicking, setIsPicking] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  const [isPhotoSourceOpen, setIsPhotoSourceOpen] = useState(false);
  const isBusy = isPicking || isUploading;
  const isComplete = Boolean(mission.photoKey);

  useEffect(() => {
    if (!mission.photoKey) return;
    let isCurrent = true;
    void getPreviewImage(mission.photoKey).then((response) => {
      if (isCurrent) setPreviewUrl(response.data?.preSignedUrl);
    }).catch(() => {
      if (isCurrent) toast({ title: '인증 사진을 불러오지 못했어요.' });
    });
    return () => {
      isCurrent = false;
    };
  }, [mission.photoKey]);

  const handleBack = () => {
    if (isBusy) return;
    if (photo && !isComplete) setIsExitDialogOpen(true);
    else void back();
  };
  useNativeBackToClose(!isPhotoSourceOpen && (isBusy || Boolean(photo && !isComplete)), handleBack);

  const handlePick = async (source: 'camera' | 'library') => {
    if (isBusy) return;
    setIsPhotoSourceOpen(false);
    setIsPicking(true);
    try {
      const selected = await pickImage({ source, skipUpload: true, includePreview: true, selectionLimit: 1 });
      if (selected.cancelled) return;
      const asset = selected.assets?.[0] as WebImageAsset | undefined;
      if (asset?.uri || asset?.file) setPhoto(asset);
      else toast({ title: '선택한 사진을 불러오지 못했어요.' });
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
    if (photo?.uri.startsWith('blob:')) URL.revokeObjectURL(photo.uri);
  }, [photo]);

  const handleCertify = async () => {
    if (!photo || isBusy || isComplete) return;
    setIsExitDialogOpen(false);
    setIsUploading(true);
    try {
      const { uploaded } = await uploadPickedAssets([photo]);
      const asset = uploaded[0];
      if (!asset?.key || !mission.certify(asset.key)) throw new Error('Unable to save mission photo');
      setPreviewUrl(asset.preSignedUrl);
    } catch {
      toast({ title: '미션을 인증하지 못했어요. 잠시 후 다시 시도해 주세요.' });
    } finally {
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
      {mission.confirmed ? (
        <>
          <div className='min-h-0 flex-1 overflow-y-auto'>
            {isComplete && (
              <div className='px-4 pt-8 text-center'>
                <p className='h2-extrabold'>오늘의 미션 수행 완료!</p>
              </div>
            )}
            <section className='flex flex-col gap-5 px-4 pt-5 pb-6'>
              {!isComplete && (
                <div className='flex items-center gap-2.5'>
                  <h2 className='body1-bold'>오늘의 산책 미션</h2>
                  <span className='caption1-semibold bg-primitive-orange-50 text-text-accent inline-flex h-6 items-center rounded-lg px-2'>
                    진행 중
                  </span>
                </div>
              )}
              <div className='border-line-200 flex flex-col items-center gap-1 rounded-2xl border p-5 text-center'>
                <p className='h2-extrabold'>{mission.confirmed[0]}</p>
                <p className='body2-regular text-text-secondary'>{mission.confirmed[1]}</p>
                {isComplete && previewUrl && <img className='mt-3 aspect-video w-full rounded-xl object-cover' src={previewUrl} alt='미션 인증 사진' />}
              </div>
            </section>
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
          {!isComplete && (
            <footer className='bg-bg-0 flex shrink-0 flex-col gap-1 px-4'>
              <ActionButton type='button' variant='primaryFill' size='large' className='body1-bold' disabled={!photo || isBusy} onClick={() => void handleCertify()}>
                {isUploading ? '인증 중…' : '인증 완료'}
              </ActionButton>
              <p className='label-semibold text-text-tertiary px-2 py-3.5 text-center'>
                미션과 인증사진으로 강아지의 일기를 쓸 수 있어요
              </p>
            </footer>
          )}
        </>
      ) : (
        <p className='body2-regular text-text-secondary p-4'>오늘 확정한 산책 미션이 없어요.</p>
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
        description='지금 이 페이지를 나가면 선택한 사진은 저장되지 않아요. 이 사진으로 인증할까요?'
        cancelLabel='나가기'
        confirmLabel='인증하기'
        onClose={() => { setIsExitDialogOpen(false); void back(); }}
        onConfirm={() => void handleCertify()}
      />
    </main>
  );
};

export { WalkMissionCertificationPage };
