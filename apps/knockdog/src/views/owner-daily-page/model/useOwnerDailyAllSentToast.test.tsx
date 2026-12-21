// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { STORAGE_KEYS } from '@shared/constants/storage';
import { getKstDateKey } from '@shared/lib/calendar-date';
import { safeLocalStorage } from '@shared/lib/storage';
import { toast } from '@shared/ui/toast';

import { OWNER_DAILY_ALL_SENT_TOAST } from '../config/ownerDailyContent';
import { useOwnerDailyAllSentToast } from './useOwnerDailyAllSentToast';

vi.mock('@shared/ui/toast', () => ({ toast: vi.fn() }));

afterEach(() => {
  cleanup();
  delete window.__knockdogNativeTabFocused;
  safeLocalStorage.remove(STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST);
  vi.clearAllMocks();
});

test('오늘 등원목록으로 복귀하면 발송 완료 토스트를 한 번만 표시한다', () => {
  safeLocalStorage.set(STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST, getKstDateKey(new Date()));
  const { rerender } = renderHook((isList: boolean) => useOwnerDailyAllSentToast(isList), { initialProps: false });
  expect(toast).not.toHaveBeenCalled();

  window.__knockdogNativeTabFocused = false;
  rerender(true);
  window.dispatchEvent(new Event('knockdog:owner-daily-tab-sync'));
  expect(toast).not.toHaveBeenCalled();

  window.__knockdogNativeTabFocused = true;
  window.dispatchEvent(new Event('knockdog:native-tab-focus'));
  window.dispatchEvent(new Event('focus'));
  expect(toast).toHaveBeenCalledTimes(1);
  expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: OWNER_DAILY_ALL_SENT_TOAST }));
});
