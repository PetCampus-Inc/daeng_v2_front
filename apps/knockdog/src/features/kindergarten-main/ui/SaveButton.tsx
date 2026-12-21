'use client';

import { useId } from 'react';
import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

type SaveButtonVariant = 'bookmark' | 'close';
type SaveButtonAppearance = 'circle' | 'plain';

interface SaveButtonProps {
  /** bookmark=저장 토글, close=닫기 */
  variant: SaveButtonVariant;
  /** 저장된 상태 (variant가 bookmark일 때만 사용) */
  saved?: boolean;
  /** circle=36px 원형 버튼(정보 영역), plain=배경 없는 24px 아이콘(상단 헤더) */
  appearance?: SaveButtonAppearance;
  disabled?: boolean;
  className?: string;
  onClick?: () => void;
}

/**
 * Figma save_button의 저장 전 아이콘. 선(1.5px)으로 그린 북마크라 기존 BookmarkLine(2px 선, 더 작은 크기)과 모양이 달라 따로 둔다.
 * Figma는 선 두께 3px을 안쪽으로 마스크해 1.5px로 보이게 하므로 같은 방식으로 그린다.
 */
function BookmarkStrokeIcon({ className }: { className?: string }) {
  const maskId = `bookmark-stroke-${useId().replace(/:/g, '')}`;
  const outline =
    'M17.0001 3.00024C17.5306 3.00024 18.0393 3.21096 18.4143 3.58603C18.7894 3.9611 19.0001 4.46981 19.0001 5.00024V20.0002C19.0001 20.1754 18.954 20.3474 18.8666 20.4991C18.7792 20.6509 18.6534 20.777 18.502 20.8649C18.3505 20.9528 18.1786 20.9993 18.0035 20.9999C17.8284 21.0005 17.6562 20.9551 17.5041 20.8682L12.9921 18.2902C12.69 18.1177 12.3481 18.0269 12.0001 18.0269C11.6522 18.0269 11.3103 18.1177 11.0081 18.2902L6.49612 20.8682C6.34406 20.9551 6.17186 21.0005 5.99674 20.9999C5.82163 20.9993 5.64973 20.9528 5.49826 20.8649C5.3468 20.777 5.22106 20.6509 5.13364 20.4991C5.04622 20.3474 5.00018 20.1754 5.00012 20.0002V5.00024C5.00012 4.46981 5.21084 3.9611 5.58591 3.58603C5.96098 3.21096 6.46969 3.00024 7.00012 3.00024H17.0001Z';

  return (
    <svg className={className} viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <mask id={maskId} fill='white'>
        <path d={outline} />
      </mask>
      <path
        d={outline}
        stroke='currentColor'
        strokeWidth='3'
        strokeLinecap='round'
        strokeLinejoin='round'
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

/**
 * 유치원 저장·닫기 버튼 (Figma save_button)
 * - circle: 정보 영역 우측 상단 36px 원형(배경 fill-secondary-100, 저장 20px / 닫기 18px)
 * - plain: 상단 헤더용 배경 없는 24px 아이콘
 */
function SaveButton({ variant, saved = false, appearance = 'circle', disabled, className, onClick }: SaveButtonProps) {
  const isCircle = appearance === 'circle';
  const iconSizeClassName = variant === 'close' && isCircle ? 'size-x4_5' : isCircle ? 'size-x5' : 'size-x6';
  // 저장 전 아이콘(#41424A)은 fill-secondary-700과 같고, 저장됨·닫기 아이콘(#48484D)은 대응하는 토큰이 없다.
  const iconColorClassName = variant === 'bookmark' && !saved ? 'text-fill-secondary-700' : 'text-[#48484d]';
  const label = variant === 'close' ? '닫기' : saved ? '저장 해제' : '저장';

  return (
    <button
      type='button'
      aria-label={label}
      aria-pressed={variant === 'bookmark' ? saved : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex shrink-0 cursor-pointer items-center justify-center',
        isCircle ? 'bg-fill-secondary-100 size-x9 overflow-hidden rounded-full' : 'size-x6',
        iconColorClassName,
        className
      )}
    >
      {variant === 'close' ? (
        <Icon icon='CloseStroke' className={iconSizeClassName} />
      ) : saved ? (
        <Icon icon='BookmarkFill' className={iconSizeClassName} />
      ) : (
        <BookmarkStrokeIcon className={iconSizeClassName} />
      )}
    </button>
  );
}

export { SaveButton };
export type { SaveButtonProps };
