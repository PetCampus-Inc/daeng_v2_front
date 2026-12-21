'use client';

import { useEffect, useRef, useState } from 'react';
import { Switch } from '@knockdog/ui';
import { overlay } from 'overlay-kit';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { getSchoolNews } from '@entities/school-news';
import { openConfirmDialog } from '@shared/lib/bridge';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { toast } from '@shared/ui/toast';

interface OwnerKindergartenNewsWriteSettingsSheetProps {
  isOpen: boolean;
  close: () => void;
  mode?: 'write' | 'edit';
  /** 수정 중인 소식 id — 본인이 이미 공지면 교체 확인 생략 */
  editingNewsId?: string;
  schoolId: number | null;
  isAnnouncement: boolean;
  notifyGuardiansOnUpload: boolean;
  onAnnouncementChange: (value: boolean) => void;
  onNotifyGuardiansChange: (value: boolean) => void;
}

/** 글쓰기 설정 — 공지 등록 / 업로드/수정 알림 토글 */
function OwnerKindergartenNewsWriteSettingsSheet({
  isOpen,
  close,
  mode = 'write',
  editingNewsId,
  schoolId,
  isAnnouncement: initialIsAnnouncement,
  notifyGuardiansOnUpload: initialNotifyGuardiansOnUpload,
  onAnnouncementChange,
  onNotifyGuardiansChange,
}: OwnerKindergartenNewsWriteSettingsSheetProps) {
  const { write } = ownerKindergartenNewsContent;
  const notifyLabel =
    mode === 'edit' ? write.settingsNotifyLabelOnEdit : write.settingsNotifyLabel;
  const isCheckingRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isAnnouncement, setIsAnnouncement] = useState(initialIsAnnouncement);
  const [notifyGuardiansOnUpload, setNotifyGuardiansOnUpload] = useState(
    initialNotifyGuardiansOnUpload
  );

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) setShouldRender(true);
  }, [isOpen]);

  if (!shouldRender) return null;

  const enableAnnouncement = () => {
    setIsAnnouncement(true);
    onAnnouncementChange(true);
  };

  /** 이미 공지가 있을 때 교체 확인창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다. */
  const openAnnouncementReplaceDialog = async () => {
    const { announcementReplaceDialog } = write;
    const result = await openConfirmDialog(announcementReplaceDialog);
    if (result.status === 'pending') return;

    if (result.status === 'resolved') {
      if (result.action === 'confirm') enableAnnouncement();
      return;
    }

    overlay.open(({ isOpen: isDialogOpen, close: closeDialog }) => (
      <ConfirmDialog
        {...announcementReplaceDialog}
        isOpen={isDialogOpen}
        onClose={closeDialog}
        onConfirm={() => {
          enableAnnouncement();
          closeDialog();
        }}
      />
    ));
  };

  const handleAnnouncementChange = async (value: boolean) => {
    if (!value) {
      setIsAnnouncement(false);
      onAnnouncementChange(false);
      return;
    }

    if (isAnnouncement || isCheckingRef.current || schoolId == null) return;

    isCheckingRef.current = true;
    try {
      const { data } = await getSchoolNews({ schoolId });
      if (!isOpenRef.current) return;
      const hasOtherAnnouncement = data?.items?.some(
        (item) => item.notice && String(item.id) !== editingNewsId
      );

      if (hasOtherAnnouncement) {
        await openAnnouncementReplaceDialog();
      } else {
        enableAnnouncement();
      }
    } catch {
      const message = write.announcementCheckFailed;
      toast({ title: message, nativeTitle: message });
    } finally {
      isCheckingRef.current = false;
    }
  };

  const handleNotifyGuardiansChange = (value: boolean) => {
    setNotifyGuardiansOnUpload(value);
    onNotifyGuardiansChange(value);
  };

  return (
    <BottomSheet.Root
      open={isOpen}
      repositionInputs={false}
      noBodyStyles
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <BottomSheet.Portal>
        <BottomSheet.Overlay
          className='z-overlay bg-[#0f141a]/70'
          style={{ zIndex: 'var(--z-index-overlay)' }}
        />
        <BottomSheet.Body
          className='z-modal rounded-t-[24px] pb-[calc(12px+max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px)))]'
          style={{ zIndex: 'var(--z-index-modal)' }}
        >
          <BottomSheet.Handle className='bg-fill-secondary-400! mb-4 h-1! w-9! opacity-100!' />
          <BottomSheet.Header className='items-center justify-between px-4!'>
            <BottomSheet.Title className='h2-extrabold!'>{write.settingsSheetTitle}</BottomSheet.Title>
            <BottomSheet.CloseButton aria-label={write.settingsSheetCloseAriaLabel} />
          </BottomSheet.Header>
          <BottomSheet.Content padded={false} className='flex flex-col gap-3 px-4 pt-4'>
            <div className='flex w-full min-h-11 items-center justify-between gap-2'>
              <p className='body1-regular text-text-primary font-semibold!'>
                {write.settingsAnnouncementLabel}
              </p>
              <Switch
                aria-label={write.settingsAnnouncementLabel}
                pressed={isAnnouncement}
                onPressedChange={handleAnnouncementChange}
              />
            </div>
            <div className='flex w-full min-h-11 items-center justify-between gap-2'>
              <p className='body1-regular text-text-primary font-semibold!'>{notifyLabel}</p>
              <Switch
                aria-label={notifyLabel}
                pressed={notifyGuardiansOnUpload}
                onPressedChange={handleNotifyGuardiansChange}
              />
            </div>
            <p className='radius-r3 bg-bg-100 body2-regular text-text-secondary px-4 py-3'>
              {write.settingsAnnouncementDescription}
            </p>
          </BottomSheet.Content>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
}

export { OwnerKindergartenNewsWriteSettingsSheet };
