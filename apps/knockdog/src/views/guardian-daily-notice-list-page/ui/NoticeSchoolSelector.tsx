'use client';

import { useState } from 'react';
import { ActionButton, Icon, RadioGroup, RadioGroupItem } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import type { GuardianSchoolConnection } from '@entities/guardian-home';
import { getKstDateKey } from '@shared/lib/calendar-date';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { KindergartenSelectThumbnail } from '@shared/ui/kindergarten-select-sheet';

const formatDate = (date: Date) => getKstDateKey(date).replaceAll('-', '.');

const NoticeSchoolProfile = ({ school }: { school: GuardianSchoolConnection }) => {
  const from = school.firstConnectedAt ?? school.connectedAt;
  const until = school.disconnectedAt;
  const period = [from && formatDate(from), until ? formatDate(until) : '현재'].filter(Boolean).join(' ~ ');
  return (
    <>
      <KindergartenSelectThumbnail imageUrl={school.imageUrl} isSelected={false} />
      <span className='flex min-w-0 flex-1 flex-col gap-1 text-left'>
        <span className='flex items-center gap-1.5'>
          <span className='body1-bold text-text-primary truncate'>{school.name}</span>
          <span
            className={cn(
              'caption1-semibold radius-r2 shrink-0 px-2 py-1',
              until ? 'bg-bg-100 text-text-tertiary' : 'bg-fill-primary-50 text-text-accent'
            )}
          >
            {until ? '연결 해제' : '연결 중'}
          </span>
        </span>
        <span className='caption1-regular text-text-tertiary break-keep'>
          {period} · 등원 {school.attendedDays}회
        </span>
      </span>
    </>
  );
};

interface NoticeSchoolSelectorProps {
  schools: GuardianSchoolConnection[];
  selected: GuardianSchoolConnection;
  onSelect: (id: string) => void;
}

export const NoticeSchoolSelector = ({ schools, selected, onSelect }: NoticeSchoolSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingId, setPendingId] = useState(selected.schoolId);
  const handleOpen = () => {
    setPendingId(selected.schoolId);
    setIsOpen(true);
  };
  const handleConfirm = () => {
    if (pendingId !== selected.schoolId) onSelect(pendingId);
    setIsOpen(false);
  };
  return (
    <>
      <div className='px-4 pt-4'>
        <button
          type='button'
          aria-haspopup='dialog'
          aria-expanded={isOpen}
          onClick={handleOpen}
          className='border-line-200 radius-r4 flex min-h-24 w-full items-center gap-3 border px-3.5 py-4'
        >
          <NoticeSchoolProfile school={selected} />
          <span className='bg-bg-50 flex size-8 shrink-0 items-center justify-center rounded-full'>
            <Icon icon='ChevronBottom' className='text-text-caption size-4' />
          </span>
        </button>
      </div>
      <BottomSheet.Root open={isOpen} onOpenChange={setIsOpen}>
        <BottomSheet.Overlay className='z-overlay' />
        <BottomSheet.Body className='z-modal pb-[max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px))]'>
          <BottomSheet.Handle />
          <BottomSheet.Header>
            <BottomSheet.Title className='w-full text-left'>유치원 선택</BottomSheet.Title>
          </BottomSheet.Header>
          <RadioGroup
            value={pendingId}
            onValueChange={setPendingId}
            aria-label='유치원 선택'
            className='max-h-[min(252px,42dvh)] gap-0 overflow-y-auto overscroll-contain px-6'
            data-vaul-no-drag
          >
            {schools.map((school) => (
              <div key={school.schoolId} className='flex min-h-[72px] shrink-0 items-center gap-3'>
                <label
                  className='flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3'
                  htmlFor={'notice-school-' + school.schoolId}
                >
                  <NoticeSchoolProfile school={school} />
                </label>
                <RadioGroupItem id={'notice-school-' + school.schoolId} value={school.schoolId} />
              </div>
            ))}
          </RadioGroup>
          <div className='flex gap-2 px-4 py-7'>
            <ActionButton
              type='button'
              className='flex-1'
              variant='primaryLine'
              size='large'
              onClick={() => setIsOpen(false)}
            >
              닫기
            </ActionButton>
            <ActionButton type='button' className='flex-1' variant='primaryFill' size='large' onClick={handleConfirm}>
              선택
            </ActionButton>
          </div>
        </BottomSheet.Body>
      </BottomSheet.Root>
    </>
  );
};
