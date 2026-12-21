import { getKstDateKey } from '@shared/lib/calendar-date';

/** `YYYY-MM-DD`에 날짜 수를 더한다. */
function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

/** 시작일부터 `value`개월/일 동안 쓰는 이용권의 마지막 날 */
function getExpiryDateKey(startDate: string, value: number, unit: 'DAY' | 'MONTH') {
  if (unit === 'DAY') return addDays(startDate, value - 1);

  const date = new Date(`${startDate}T00:00:00Z`);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + value);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));

  return addDays(date.toISOString().slice(0, 10), -1);
}

export { addDays, getExpiryDateKey, getKstDateKey };
