'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface MemoBoxProps {
  /** 저장한 메모 본문. 비어 있으면 '메모 추가' 안내 상태로 그린다 */
  content?: string;
  /** 메모 본문을 펼쳤는지 (메모가 있을 때만 사용) */
  isExpanded?: boolean;
  /** 메모 박스 전체를 눌렀을 때: 펼침·접힘 전환 */
  onToggle?: () => void;
  /** '메모 추가' 버튼을 눌렀을 때 */
  onAdd?: () => void;
  /** '수정' 버튼을 눌렀을 때 */
  onEdit?: () => void;
  className?: string;
}

/**
 * Figma ico_chevron_top(20px, 선 1.25px). 기존 ChevronBottom은 채운 모양에 더 굵어 모양이 달라 박스 안에서만 따로 그린다.
 * 아래를 가리키는 모양이고, 펼침 상태에서는 뒤집어 위를 가리킨다.
 */
function MemoChevron({ isExpanded }: { isExpanded: boolean }) {
  return (
    <svg
      className={cn('text-text-caption size-5 shrink-0', isExpanded && 'rotate-180')}
      viewBox='0 0 20 20'
      fill='none'
      aria-hidden='true'
    >
      <path d='M5 7.5L10 12.5L15 7.5' stroke='currentColor' strokeWidth='1.25' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

/**
 * 저장한 유치원의 메모 박스 (Figma Memobox)
 * - 메모가 없으면: 안내 문구 + '메모 추가'
 * - 메모가 있으면: '메모' + '수정', 본문은 접힘(1줄 말줄임) / 펼침, 박스 전체를 누르면 전환
 */
function MemoBox({ content = '', isExpanded = false, onToggle, onAdd, onEdit, className }: MemoBoxProps) {
  const hasContent = content.length > 0;

  const handleEditClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onEdit?.();
  };

  const handleBodyKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onToggle?.();
  };

  if (!hasContent) {
    return (
      <div
        className={cn('bg-bg-50 radius-r2 pl-x3 pr-x4 py-x2_5 gap-x1 flex h-10 w-full items-center justify-between', className)}
      >
        <div className='gap-x1 flex h-full min-w-0 items-center'>
          <div className='flex h-full items-start pt-[2px]'>
            <Icon icon='BookmarkFill' className='text-text-caption size-4' />
          </div>
          <p className='body2-regular text-text-caption min-w-0 truncate'>저장한 유치원에 메모를 추가할 수 있어요.</p>
        </div>
        <button type='button' className='label-semibold text-text-accent shrink-0 cursor-pointer' onClick={onAdd}>
          메모 추가
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn('bg-bg-50 radius-r2 pl-x3 pr-x4 py-x2_5 gap-x1_5 flex w-full cursor-pointer flex-col', className)}
      onClick={onToggle}
    >
      <div className='gap-x1 flex w-full items-start'>
        <div className='gap-x1 flex min-w-0 flex-1 items-center self-stretch'>
          <div className='flex h-full items-start pt-[2px]'>
            <Icon icon='BookmarkFill' className='text-text-caption size-4' />
          </div>
          <p className='body2-semibold text-text-secondary min-w-0 truncate'>메모</p>
        </div>
        <button type='button' className='label-semibold text-text-accent shrink-0 cursor-pointer' onClick={handleEditClick}>
          수정
        </button>
      </div>
      <div
        role='button'
        tabIndex={0}
        aria-expanded={isExpanded}
        className='flex w-full items-end justify-between pl-[18px]'
        onKeyDown={handleBodyKeyDown}
      >
        <p
          className={cn(
            'body2-regular text-text-secondary min-w-0 flex-1',
            isExpanded ? 'break-words whitespace-pre-wrap' : 'truncate'
          )}
        >
          {content}
        </p>
        <MemoChevron isExpanded={isExpanded} />
      </div>
    </div>
  );
}

export { MemoBox };
export type { MemoBoxProps };
