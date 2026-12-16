'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

import { cn } from '@knockdog/ui/lib';

import { ownerTourContent } from '../config/ownerTourContent';

/** 칩 크기(px). 펼치면 아래 여백 안에 끝내기 버튼(간격 14 + 높이 30 + 여백 16)이 드러난다. */
const EXPANDED_WIDTH = 174;
const PADDING_X = 16;
const COLLAPSED_PADDING_Y = 8;
const EXPANDED_PADDING_TOP = 16;
const EXPANDED_PADDING_BOTTOM = 60;

interface OwnerTourChipViewProps {
  isExpanded: boolean;
  onToggle?: () => void;
  onEnd?: () => void;
}

/** '원장 모드 체험 중' 칩. 펼치면 끝내기 버튼이 보인다. */
function OwnerTourChipView({ isExpanded, onToggle, onEnd }: OwnerTourChipViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const labelRef = useRef<HTMLDivElement>(null);
  const [labelWidth, setLabelWidth] = useState<number>();
  // 누르기 전의 크기 변화(처음 재기, 글꼴 로딩)는 움직임 없이 바로 반영한다.
  const [hasToggled, setHasToggled] = useState(false);

  /** 누르면 펼치거나 접는다. */
  const handleToggle = () => {
    setHasToggled(true);
    onToggle?.();
  };

  // 'auto' 너비는 부드럽게 바꿀 수 없어, 글자 너비를 재서 숫자로 준다. 글꼴이 늦게 와도 다시 잰다.
  useEffect(() => {
    const element = labelRef.current;
    if (!element) return;

    const observer = new ResizeObserver(() => setLabelWidth(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const transition = shouldReduceMotion
    ? ({ duration: 0 } as const)
    : ({ type: 'spring', duration: 0.45, bounce: 0.15 } as const);
  const collapsedWidth = labelWidth ? labelWidth + PADDING_X * 2 : undefined;

  return (
    <div
      style={{
        width: isExpanded ? EXPANDED_WIDTH : collapsedWidth,
        paddingTop: isExpanded ? EXPANDED_PADDING_TOP : COLLAPSED_PADDING_Y,
        paddingBottom: isExpanded ? EXPANDED_PADDING_BOTTOM : COLLAPSED_PADDING_Y,
      }}
      className={cn(
        'bg-fill-secondary-800 flex flex-col items-center overflow-hidden rounded-[18px] px-4 shadow-[0_4px_8px_#70727c1a]',
        // 살짝 넘쳤다가 돌아오는 곡선
        hasToggled &&
          'transition-[width,padding] duration-[450ms] ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none'
      )}
    >
      <div ref={labelRef} className='relative w-max'>
        {/* 접었을 때 칩 어디를 눌러도 펼쳐지게, 여백까지 누를 수 있게 넓힌다. */}
        <button
          type='button'
          aria-expanded={isExpanded}
          onClick={handleToggle}
          className='relative flex items-center justify-center gap-2 after:absolute after:-inset-x-4 after:-inset-y-2'
        >
          <img src='/images/owner-tour/chip-dot.svg' alt='' className='size-2' />
          <span className='label-semibold text-text-primary-inverse whitespace-nowrap'>
            {ownerTourContent.chip.label}
          </span>
        </button>
        <AnimatePresence initial={false}>
          {isExpanded ? (
            <motion.button
              type='button'
              onClick={onEnd}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1, transition: { ...transition, delay: shouldReduceMotion ? 0 : 0.05 } }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: shouldReduceMotion ? 0 : 0.12 } }}
              className='bg-fill-primary-500 text-text-primary-inverse absolute top-full left-1/2 mt-3.5 -ml-[71px] flex h-[30px] w-[142px] items-center justify-center rounded-xl text-[11px] leading-[14px] font-semibold'
            >
              {ownerTourContent.chip.end}
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export { OwnerTourChipView };
