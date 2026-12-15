import { formatDateKey } from '@shared/lib/calendar-date';

export const getNoticeReadKey = (userId?: string, petId?: string | null, schoolId?: string | null) =>
  ['guardian-notice', userId, petId, schoolId].join(':');

export const isNoticeRead = (key: string, date: string) => {
  try {
    return window.localStorage.getItem(key) === date;
  } catch {
    return false;
  }
};

export const markNoticeRead = (key: string, date: string) => {
  if (date !== formatDateKey(new Date())) return;
  try {
    window.localStorage.setItem(key, date);
  } catch {
    return;
  }
  window.dispatchEvent(new Event('guardian-notice-read'));
};
