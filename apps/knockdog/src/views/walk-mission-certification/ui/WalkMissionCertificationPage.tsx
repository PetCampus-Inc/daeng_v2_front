'use client';

import { useEffect, useState } from 'react';
import { ActionButton, Icon } from '@knockdog/ui';

import { useDailyWalkMission } from '@entities/walk-mission';
import { useNativeBackToClose, useStackNavigation } from '@shared/lib/bridge';
import { getPreviewImage, uploadPickedAssets, useImagePicker, type WebImageAsset } from '@shared/lib/media';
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
  useNativeBackToClose(isBusy || Boolean(photo && !isComplete), handleBack);

  const handlePick = async (source: 'camera' | 'library') => {
    if (isBusy) return;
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

  return (
    <main className='bg-bg-0 text-text-primary mx-auto flex min-h-0 w-full max-w-120 flex-1 flex-col'>
      <header className='border-line-100 flex shrink-0 items-center gap-2 border-b px-4 py-3'>
        <button type='button' aria-label='뒤로가기' className='grid size-8 place-items-center' onClick={handleBack}>
          <Icon icon='ChevronLeft' className='size-6' />
        </button>
        <h1 className='h3-extrabold'>산책 미션 인증</h1>
      </header>
      {mission.confirmed ? (
        <>
          <div className='min-h-0 flex-1 overflow-y-auto'>
            {isComplete && (
              <div className='px-4 pt-8 text-center'>
                <p className='h2-extrabold'>오늘의 미션 수행 완료!</p>
              </div>
            )}
            <section className='flex flex-col gap-3 p-4'>
              {!isComplete && <h2 className='body2-bold'>오늘의 산책 미션 <span className='caption2-semibold text-text-accent ml-1'>진행 중</span></h2>}
              <div className='border-line-200 flex flex-col items-center gap-1 rounded-2xl border px-4 py-5 text-center'>
                <p className='h3-extrabold'>{mission.confirmed[0]}</p>
                <p className='body2-regular text-text-secondary'>{mission.confirmed[1]}</p>
                {isComplete && previewUrl && <img className='mt-3 aspect-video w-full rounded-xl object-cover' src={previewUrl} alt='미션 인증 사진' />}
              </div>
            </section>
            {!isComplete && (
              <section className='border-line-100 flex flex-col gap-3 border-t-4 p-4'>
                <div>
                  <h2 className='body2-bold'>미션 인증하기</h2>
                  <p className='caption1-regular text-text-secondary'>사진으로 미션 수행 결과를 판단하지 않아요.</p>
                </div>
                {photo && <img className='aspect-video w-full rounded-xl object-cover' src={photo.previewUrl || photo.uri} alt='선택한 인증 사진' />}
                <div className='border-line-accent flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4'>
                  <p className='body2-regular text-text-secondary'>{photo ? '인증 사진 다시 선택' : '미션을 수행한 사진 1장을 올려 주세요'}</p>
                  <div className='flex gap-2'>
                    <ActionButton variant='secondaryLine' size='small' disabled={isBusy} onClick={() => void handlePick('camera')}>사진 찍기</ActionButton>
                    <ActionButton variant='secondaryLine' size='small' disabled={isBusy} onClick={() => void handlePick('library')}>앨범에서 선택</ActionButton>
                  </div>
                </div>
              </section>
            )}
          </div>
          {!isComplete && (
            <footer className='p-4'>
              <ActionButton type='button' variant='primaryFill' size='large' disabled={!photo || isBusy} onClick={() => void handleCertify()}>
                {isUploading ? '인증 중…' : '인증 완료'}
              </ActionButton>
            </footer>
          )}
        </>
      ) : (
        <p className='body2-regular text-text-secondary p-4'>오늘 확정한 산책 미션이 없어요.</p>
      )}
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
