import { useEffect } from 'react';

import { OWNER_DAILY_ALL_SENT_TOAST } from '@views/owner-daily-page/config/ownerDailyContent';

import { STORAGE_KEYS } from '@shared/constants/storage';
import { getKstDateKey } from '@shared/lib/calendar-date';
import { safeLocalStorage } from '@shared/lib/storage';
import { toast } from '@shared/ui/toast';

/** 알림장 작성 화면이 남긴 완료 표시를 읽고, 일과 등원목록에서 한 번만 토스트를 띄운다. */
const useOwnerDailyAllSentToast = () => {
  useEffect(() => {
    const showIfNeeded = () => {
      const sentDate = safeLocalStorage.get(STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST);
      if (sentDate == null) return;

      safeLocalStorage.remove(STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST);
      if (sentDate !== getKstDateKey(new Date())) return;

      toast({
        type: 'success',
        shape: 'rounded',
        position: 'bottom',
        nativeTitle: OWNER_DAILY_ALL_SENT_TOAST,
        title: OWNER_DAILY_ALL_SENT_TOAST,
      });
    };

    showIfNeeded();
    window.addEventListener('popstate', showIfNeeded);
    window.addEventListener('knockdog:owner-daily-tab-sync', showIfNeeded);
    window.addEventListener('focus', showIfNeeded);
    document.addEventListener('visibilitychange', showIfNeeded);

    return () => {
      window.removeEventListener('popstate', showIfNeeded);
      window.removeEventListener('knockdog:owner-daily-tab-sync', showIfNeeded);
      window.removeEventListener('focus', showIfNeeded);
      document.removeEventListener('visibilitychange', showIfNeeded);
    };
  }, []);
};

export { useOwnerDailyAllSentToast };
