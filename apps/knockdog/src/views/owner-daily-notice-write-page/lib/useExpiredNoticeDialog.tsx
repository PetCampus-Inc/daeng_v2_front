'use client';

import { useCallback, useEffect } from 'react';
import { overlay } from 'overlay-kit';

import { ownerDailyNoticeWriteContent } from '@views/owner-daily-notice-write-page/config/ownerDailyNoticeWriteContent';

import { route } from '@shared/constants/route';
import { STORAGE_KEYS } from '@shared/constants/storage';
import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import { safeLocalStorage, safeSessionStorage } from '@shared/lib/storage';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { toast } from '@shared/ui/toast';

/**
 * 만료된 알림장 안내창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다.
 * @returns 화면을 벗어날 때 안내창을 거두는 함수
 */
function openExpiredNoticeDialog(onConfirm: () => void) {
  const { expiredTitle, expiredDescription, expiredConfirmLabel } = ownerDailyNoticeWriteContent;
  const confirmCopy = { title: expiredTitle, description: expiredDescription, confirmLabel: expiredConfirmLabel };
  let overlayId: string | null = null;
  let isCancelled = false;

  openConfirmDialog({ ...confirmCopy, showCancelButton: false }).then((result) => {
    if (result.status === 'pending' || isCancelled) return;

    if (result.status === 'resolved') {
      if (result.action === 'confirm') onConfirm();
      return;
    }

    overlayId = overlay.open(({ isOpen, close }) => (
<ConfirmDialog
          {...confirmCopy}
          dismissible={false}
          isOpen={isOpen}
          onClose={close}
        onConfirm={() => {
          close();
          onConfirm();
        }}
      />
    ));
  });

  return () => {
    isCancelled = true;
    if (overlayId) overlay.unmount(overlayId);
  };
}

function useReturnToOwnerDailyToday() {
  const { reset } = useStackNavigation();

  return useCallback(() => {
    if (isNativeWebView()) safeLocalStorage.set(STORAGE_KEYS.OWNER_NOTICE_RETURN_AT, String(Date.now()));
    safeLocalStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'attendance-list');
    safeSessionStorage.set(STORAGE_KEYS.OWNER_DAILY_TAB, 'attendance-list');
    return reset(route.owner.daily.root, { tab: 'attendance-list' }).catch(() => {
      safeLocalStorage.remove(STORAGE_KEYS.OWNER_NOTICE_RETURN_AT);
      toast({ title: '등원목록으로 이동하지 못했어요. 다시 시도해 주세요.' });
    });
  }, [reset]);
}

function useExpiredNoticeDialog(isExpired: boolean, onConfirm: () => void) {
  useEffect(() => {
    if (!isExpired) return;

    return openExpiredNoticeDialog(onConfirm);
  }, [isExpired, onConfirm]);
}

export { openExpiredNoticeDialog, useExpiredNoticeDialog, useReturnToOwnerDailyToday };
