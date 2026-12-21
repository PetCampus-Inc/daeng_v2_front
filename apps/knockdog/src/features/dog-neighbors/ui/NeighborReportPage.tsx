import { useState } from 'react';
import Image from 'next/image';
import { ActionButton } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import type { NeighborPin, ReportBody, ReportTarget } from '../api/neighbors';

const RADIO_CLASS =
  'border-line-400 bg-bg-0 checked:border-fill-primary-500 relative m-[3px] size-[18px] shrink-0 appearance-none rounded-full border checked:after:bg-fill-primary-500 checked:after:absolute checked:after:inset-[3px] checked:after:rounded-full';

const REASONS = {
  PROFILE: [
    ['PROFILE_UNRELATED_PHOTO', '강아지와 관련 없는 사진이에요'],
    ['PROFILE_SEXUAL_PHOTO', '선정적이거나 불쾌한 사진이에요'],
    ['PROFILE_ABUSIVE_NAME', '이름에 욕설·비방·차별 표현이 있어요'],
    ['PROFILE_PERSONAL_INFO', '개인정보가 포함되어 있어요'],
    ['PROFILE_AD', '광고·홍보성 내용이에요'],
    ['PROFILE_OTHER', '기타'],
  ],
  BUBBLE: [
    ['BUBBLE_ABUSIVE', '욕설·비방·차별 표현이 있어요'],
    ['BUBBLE_PERSONAL_INFO', '연락처·위치 등 개인정보가 있어요'],
    ['BUBBLE_AD', '광고·홍보성 내용이에요'],
    ['BUBBLE_SEXUAL', '선정적이거나 불쾌한 내용이에요'],
    ['BUBBLE_REPEATED', '같은 내용이 반복돼요'],
    ['BUBBLE_OTHER', '기타'],
  ],
} as const;

interface NeighborReportPageProps {
  pin: NeighborPin;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (body: ReportBody) => void;
}

const NeighborReportPage = ({ pin, isPending, onClose, onSubmit }: NeighborReportPageProps) => {
  const [target, setTarget] = useState<ReportTarget | null>(null);
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const isDetailRequired = reason.endsWith('_OTHER');
  const canSubmit = target && reason && (!isDetailRequired || detail.trim()) && !isPending;

  return (
    <form
      className='bg-bg-0 absolute inset-0 z-30 flex flex-col'
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit && target) onSubmit({ target, reason, detail: detail.trim() || undefined });
      }}
    >
      <header className='border-line-100 flex h-[66px] shrink-0 items-center border-b pr-4 pl-4'>
        <button type='button' aria-label='돌아가기' className='mr-1' onClick={onClose} disabled={isPending}>
          <Image src='/images/dog-neighbors-report-back.svg' alt='' width={24} height={24} unoptimized />
        </button>
        <h1 className='h2-extrabold'>신고하기</h1>
      </header>
      <div className='flex-1 space-y-6 overflow-auto p-4'>
        <fieldset className='space-y-3'>
          <legend className='body2-bold mb-3'>
            신고 대상을 선택해 주세요 <span className='text-text-accent'>*</span>
          </legend>
          {(['PROFILE', 'BUBBLE'] as const).map((value) => (
            <label
              key={value}
              className={cn(
                'radius-r3 border-line-100 flex items-center gap-3 border px-4 py-3.5',
                target === value && 'border-line-accent',
                value === 'BUBBLE' && !pin.bubble && 'opacity-50'
              )}
            >
              <input
                type='radio'
                name='target'
                checked={target === value}
                disabled={value === 'BUBBLE' && !pin.bubble}
                className={RADIO_CLASS}
                onChange={() => {
                  setTarget(value);
                  setReason('');
                }}
              />
              <span className='flex flex-1 flex-col gap-0.5'>
                <strong className='caption1-regular text-text-tertiary block leading-[18px]!'>
                  {value === 'PROFILE' ? '프로필 · 사진 · 이름' : '말풍선'}
                </strong>
                <span className='body2-bold'>
                  {value === 'PROFILE'
                    ? [pin.pet.name, pin.pet.ageYears === null ? null : `${pin.pet.ageYears}살`]
                        .filter(Boolean)
                        .join(' · ')
                    : (pin.bubble?.content ?? '말풍선 없음')}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {target && (
          <fieldset className='space-y-3'>
            <legend className='body2-bold mb-3'>
              신고 사유를 선택해 주세요 <span className='text-text-accent'>*</span>
            </legend>
            {REASONS[target].map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  'body1-medium radius-r2 border-line-200 flex min-h-12 items-center gap-2 border px-4 py-[11px] text-black',
                  reason === value && 'border-line-accent'
                )}
              >
                <input
                  type='radio'
                  name='reason'
                  className={RADIO_CLASS}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        <label className='block'>
          <span className='body2-bold'>상세 내용</span>
          <span className='caption1-semibold text-text-tertiary ml-0.5'>{isDetailRequired ? '(필수)' : '(선택)'}</span>
          <div className='radius-r2 bg-bg-50 mt-2 px-4 py-3'>
            <textarea
              className='body1-regular placeholder:text-text-tertiary min-h-20 w-full resize-none bg-transparent'
              placeholder='신고하는 상세 이유를 입력하세요. 신고 사유 중 기타 선택 시 필수로 입력해 주세요.'
              maxLength={1000}
              required={isDetailRequired}
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
            />
            <span className='body2-regular text-text-caption block text-right'>{detail.length}/1000</span>
          </div>
        </label>
      </div>
      <div className='px-4 pt-2 pb-4'>
        <ActionButton
          type='submit'
          size='large'
          variant='primaryFill'
          className='w-full font-bold!'
          disabled={!canSubmit}
        >
          신고 접수하기
        </ActionButton>
      </div>
    </form>
  );
};

export { NeighborReportPage };
