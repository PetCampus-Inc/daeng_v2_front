import { formatKstTimeLabel } from '@shared/lib/calendar-date';

const DAY_END_MINUTES = 23 * 60 + 59;

function getKstNowMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

function formatScheduleClock(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const meridiem = hour24 < 12 ? '오전' : '오후';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${meridiem} ${hour12}:${String(minute).padStart(2, '0')}`;
}

function toScheduleTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** `HH:mm` 또는 날짜시각을 오전/오후 시각으로 바꾼다. */
function toScheduleClockLabel(value: string | null | undefined) {
  if (!value) return null;
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (timeMatch) return formatScheduleClock(Number(timeMatch[1]) * 60 + Number(timeMatch[2]));

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return formatKstTimeLabel(date);
}

function toScheduleMinutes(value: string | null | undefined) {
  if (!value) return null;
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (timeMatch) return Number(timeMatch[1]) * 60 + Number(timeMatch[2]);

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return getKstNowMinutes(date);
}

/** 현재 시각 다음 30분 단위부터 오늘 안에 고를 수 있는 칩 최대 5개. */
function getScheduleChipMinutes(nowMinutes: number) {
  const nextSlot = nowMinutes % 30 === 0 ? nowMinutes + 30 : Math.ceil(nowMinutes / 30) * 30;
  const chips: number[] = [];
  for (let minutes = nextSlot; minutes <= 23 * 60 + 30 && chips.length < 5; minutes += 30) {
    chips.push(minutes);
  }
  return chips;
}

function clampScheduleMinutes(minutes: number, nowMinutes: number) {
  return Math.min(DAY_END_MINUTES, Math.max(nowMinutes, minutes));
}

function toClockParts(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  return {
    meridiem: hour24 < 12 ? 'am' : 'pm',
    hour: String(hour24 % 12 === 0 ? 12 : hour24 % 12),
    minute: String(minutes % 60),
  };
}

function fromClockParts(meridiem: string, hour: string, minute: string) {
  const hour12 = Number(hour);
  const hour24 = (hour12 % 12) + (meridiem === 'pm' ? 12 : 0);
  return hour24 * 60 + Number(minute);
}

export {
  clampScheduleMinutes,
  formatScheduleClock,
  fromClockParts,
  getKstNowMinutes,
  getScheduleChipMinutes,
  toClockParts,
  toScheduleClockLabel,
  toScheduleMinutes,
  toScheduleTime,
};
