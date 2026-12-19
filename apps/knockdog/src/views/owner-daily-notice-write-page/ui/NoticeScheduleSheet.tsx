'use client';

import { useMemo, useState } from 'react';

import { ActionButton, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import { ownerDailyNoticeWriteContent } from '@views/owner-daily-notice-write-page/config/ownerDailyNoticeWriteContent';

import {
  clampScheduleMinutes,
  formatScheduleClock,
  fromClockParts,
  getKstNowMinutes,
  getScheduleChipMinutes,
  toClockParts,
} from '@shared/lib/owner-notice-schedule/noticeSchedule';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { WheelPicker } from '@shared/ui/wheel-picker';

interface NoticeScheduleSheetProps {
  isOpen: boolean;
  isPending: boolean;
  title?: string;
  initialMinutes?: number | null;
  onClose: () => void;
  onConfirm: (minutes: number) => void;
}

const MERIDIEM_OPTIONS = [
  { value: 'am', label: '오전' },
  { value: 'pm', label: '오후' },
];
const HOUR_OPTIONS = Array.from({ length: 12 }, (_, index) => {
  const hour = String(index + 1);
  return { value: hour, label: hour };
});
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, index) => ({
  value: String(index),
  label: String(index).padStart(2, '0'),
}));

function NoticeScheduleSheet({
  isOpen,
  isPending,
  title = ownerDailyNoticeWriteContent.scheduleSheetTitle,
  initialMinutes = null,
  onClose,
  onConfirm,
}: NoticeScheduleSheetProps) {
  const [nowMinutes] = useState(getKstNowMinutes);
  const chips = useMemo(() => getScheduleChipMinutes(nowMinutes), [nowMinutes]);
  const [selectedMinutes, setSelectedMinutes] = useState<number | null>(() =>
    initialMinutes == null ? null : clampScheduleMinutes(initialMinutes, getKstNowMinutes())
  );
  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [wheelParts, setWheelParts] = useState(() => toClockParts(clampScheduleMinutes(nowMinutes, nowMinutes)));
  const wheelMinutes = fromClockParts(wheelParts.meridiem, wheelParts.hour, wheelParts.minute);
  const isWheelTimeValid = clampScheduleMinutes(wheelMinutes, nowMinutes) === wheelMinutes;
  const confirmMinutes = isWheelOpen ? (isWheelTimeValid ? wheelMinutes : null) : selectedMinutes;
  const isCustom = selectedMinutes != null && !chips.includes(selectedMinutes);

  const handleCustomClick = () => {
    if (isWheelOpen) {
      setIsWheelOpen(false);
      return;
    }
    setWheelParts(toClockParts(selectedMinutes ?? clampScheduleMinutes(nowMinutes, nowMinutes)));
    if (!isCustom) setSelectedMinutes(null);
    setIsWheelOpen(true);
  };

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Body className='px-0 pb-[max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px))]'>
          <div className='flex h-8 items-start pt-3'>
            <BottomSheet.Handle className='bg-fill-secondary-400! my-0 h-1! w-9! opacity-100!' />
          </div>
          <div className='mb-4 flex h-14 items-center justify-between px-4'>
            <BottomSheet.Title className='h2-extrabold text-text-primary'>{title}</BottomSheet.Title>
            <button type='button' aria-label='닫기' className='text-text-primary' onClick={onClose}>
              <Icon icon='Close' className='size-6' />
            </button>
          </div>
          <div className='flex flex-col gap-3 px-4'>
            <div className='grid grid-cols-3 gap-2'>
              {chips.map((minutes) => {
                const isSelected = selectedMinutes === minutes;
                return (
                  <button
                    key={minutes}
                    type='button'
                    aria-pressed={isSelected}
                    className={cn(
                      'radius-r2 flex h-10 items-center justify-center border px-2.5',
                      isSelected
                        ? 'border-line-accent bg-fill-primary-50 label-semibold text-text-primary'
                        : 'border-line-200 label-medium text-text-primary bg-white'
                    )}
                    onClick={() => {
                      setSelectedMinutes(minutes);
                      setIsWheelOpen(false);
                    }}
                  >
                    {formatScheduleClock(minutes)}
                  </button>
                );
              })}
              <button
                type='button'
                aria-pressed={isWheelOpen || isCustom}
                className={cn(
                  'radius-r2 flex h-10 items-center justify-center border px-2.5',
                  isWheelOpen || isCustom
                    ? 'border-line-accent bg-fill-primary-50 label-semibold text-text-primary'
                    : 'border-line-200 label-medium text-text-secondary bg-white'
                )}
                onClick={handleCustomClick}
              >
                {isCustom && selectedMinutes != null
                  ? formatScheduleClock(selectedMinutes)
                  : ownerDailyNoticeWriteContent.scheduleCustomLabel}
              </button>
            </div>
            {isWheelOpen ? (
              <WheelPicker
                columns={[
                  {
                    id: 'meridiem',
                    options: MERIDIEM_OPTIONS,
                    value: wheelParts.meridiem,
                    onValueChange: (meridiem) => setWheelParts((current) => ({ ...current, meridiem })),
                  },
                  {
                    id: 'hour',
                    options: HOUR_OPTIONS,
                    value: wheelParts.hour,
                    onValueChange: (hour) => setWheelParts((current) => ({ ...current, hour })),
                  },
                  {
                    id: 'minute',
                    options: MINUTE_OPTIONS,
                    value: wheelParts.minute,
                    onValueChange: (minute) => setWheelParts((current) => ({ ...current, minute })),
                  },
                ]}
              />
            ) : null}
            <div className='bg-primitive-neutral-100 radius-r3 px-4 py-3'>
              <p className='body2-regular text-text-secondary whitespace-pre-line'>
                {ownerDailyNoticeWriteContent.scheduleHelp}
              </p>
            </div>
          </div>
          <div className='px-4 pt-6 pb-5'>
            <ActionButton
              type='button'
              variant='primaryFill'
              size='large'
              className='w-full font-bold'
              disabled={confirmMinutes == null || isPending}
              onClick={() => confirmMinutes != null && onConfirm(confirmMinutes)}
            >
              {confirmMinutes == null
                ? ownerDailyNoticeWriteContent.scheduleButtonLabel
                : `${formatScheduleClock(confirmMinutes)}에 보내기 예약`}
            </ActionButton>
          </div>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
}

export { NoticeScheduleSheet };
