'use client';

import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface LegacyMemoBannerProps {
  /** 배너를 눌렀을 때: 저장된 상담 체크리스트 화면(S-09)으로 이동 */
  onClick: () => void;
  className?: string;
}

/**
 * Figma v4/ico_info(20px, 선 1.75px). 기존 InfoLine은 채운 모양(24px)이라 모양이 달라 배너 안에서만 따로 그린다.
 */
function LegacyMemoInfoIcon() {
  return (
    <svg className='text-text-accent size-5 shrink-0' viewBox='0 0 20 20' fill='none' aria-hidden='true'>
      <path
        d='M18.3333 10C18.3333 14.6024 14.6024 18.3333 10 18.3333C5.39763 18.3333 1.66667 14.6024 1.66667 10C1.66667 5.39763 5.39763 1.66667 10 1.66667C14.6024 1.66667 18.3333 5.39763 18.3333 10Z'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path d='M10 13.3333V10' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round' />
      <path d='M10 6.66667H10.0083' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

/**
 * 레거시 메모(사진이 있거나 100자를 넘는 개편 전 메모)가 있을 때 메모 박스 대신 보여주는 배너 (Figma C-09)
 */
function LegacyMemoBanner({ onClick, className }: LegacyMemoBannerProps) {
  return (
    <button
      type='button'
      className={cn(
        'bg-primitive-orange-50 radius-r3 gap-x3 p-x4 flex w-full cursor-pointer items-center text-left',
        className
      )}
      onClick={onClick}
    >
      <LegacyMemoInfoIcon />
      <span className='gap-x0_5 flex min-w-0 flex-1 flex-col'>
        <span className='body2-semibold text-text-primary truncate'>메모 기능이 새롭게 바뀌었어요</span>
        <span className='caption1-regular text-text-secondary truncate'>이전에 작성한 메모를 확인하려면 탭해주세요.</span>
      </span>
      <Icon icon='ChevronRight' className='text-text-primary -m-0.5 size-6 shrink-0' />
    </button>
  );
}

export { LegacyMemoBanner };
export type { LegacyMemoBannerProps };
