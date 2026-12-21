'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

import { cn } from '@knockdog/ui/lib';

const ROW_HEIGHT = 36;
const SIDE_PAD = ROW_HEIGHT * 2;
const TAP_SLOP = 6;
const MAX_FLICK_ROWS = 8;

interface WheelPickerOption {
  value: string;
  label: string;
}

interface WheelPickerColumn {
  id: string;
  options: WheelPickerOption[];
  value: string;
  onValueChange: (value: string) => void;
}

interface WheelPickerProps {
  columns: WheelPickerColumn[];
  className?: string;
}

function optionIndex(options: WheelPickerOption[], value: string) {
  const index = options.findIndex((option) => option.value === value);
  return index < 0 ? 0 : index;
}

function clampIndex(index: number, length: number) {
  return Math.min(length - 1, Math.max(0, index));
}

function WheelColumn({ options, value, onValueChange }: WheelPickerColumn) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const settleTimerRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startScroll: number;
    lastY: number;
    lastTime: number;
    velocity: number;
  } | null>(null);
  const [activeIndex, setActiveIndex] = useState(() => optionIndex(options, value));
  const [alignTick, setAlignTick] = useState(0);

  useEffect(() => {
    if (isDraggingRef.current) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ top: optionIndex(options, value) * ROW_HEIGHT });
  }, [alignTick, options, value]);

  useEffect(
    () => () => {
      if (settleTimerRef.current != null) window.clearTimeout(settleTimerRef.current);
    },
    []
  );

  const settle = () => {
    const scroller = scrollerRef.current;
    if (!scroller || options.length === 0) return;
    const index = clampIndex(Math.round(scroller.scrollTop / ROW_HEIGHT), options.length);
    setActiveIndex(index);
    scroller.scrollTo({ top: index * ROW_HEIGHT });
    const next = options[index];
    if (next && next.value !== value) onValueChange(next.value);
    setAlignTick((tick) => tick + 1);
  };

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    setActiveIndex(clampIndex(Math.round(scroller.scrollTop / ROW_HEIGHT), options.length));
    if (isDraggingRef.current) return;
    if (settleTimerRef.current != null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(settle, 80);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    isDraggingRef.current = true;
    suppressClickRef.current = false;
    if (settleTimerRef.current != null) window.clearTimeout(settleTimerRef.current);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startScroll: scroller.scrollTop,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocity: 0,
    };
    scroller.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const scroller = scrollerRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !scroller) return;
    const now = performance.now();
    const elapsed = now - drag.lastTime;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    const maxScroll = Math.max(0, (options.length - 1) * ROW_HEIGHT);
    scroller.scrollTop = Math.min(maxScroll, Math.max(0, drag.startScroll - (event.clientY - drag.startY)));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const scroller = scrollerRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !scroller) return;
    const moved = Math.abs(event.clientY - drag.startY) > TAP_SLOP;
    suppressClickRef.current = true;
    const maxScroll = Math.max(0, (options.length - 1) * ROW_HEIGHT);
    if (moved) {
      const velocity = performance.now() - drag.lastTime > 40 ? 0 : drag.velocity;
      const flick = Math.min(MAX_FLICK_ROWS * ROW_HEIGHT, Math.max(-MAX_FLICK_ROWS * ROW_HEIGHT, -velocity * 180));
      scroller.scrollTop = Math.min(maxScroll, Math.max(0, scroller.scrollTop + flick));
    } else {
      const offsetY = event.clientY - scroller.getBoundingClientRect().top + scroller.scrollTop - SIDE_PAD;
      scroller.scrollTop = clampIndex(Math.floor(offsetY / ROW_HEIGHT), options.length) * ROW_HEIGHT;
    }
    dragRef.current = null;
    isDraggingRef.current = false;
    if (scroller.hasPointerCapture(event.pointerId)) scroller.releasePointerCapture(event.pointerId);
    settle();
  };

  return (
    <div
      ref={scrollerRef}
      data-vaul-no-drag
      className='relative z-10 h-[180px] min-w-0 flex-1 touch-none overflow-y-auto bg-transparent select-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      onScroll={handleScroll}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div style={{ height: SIDE_PAD }} />
      {options.map((option, index) => {
        const distance = Math.abs(index - activeIndex);
        return (
          <button
            key={option.value}
            type='button'
            className={cn(
              'flex h-9 w-full snap-center items-center justify-center border-0 bg-transparent p-0',
              distance === 0 && 'text-text-primary text-[20px] leading-7 font-semibold tracking-[-0.4px]',
              distance === 1 && 'body1-regular text-text-tertiary',
              distance > 1 && 'body2-regular text-text-caption'
            )}
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              onValueChange(option.value);
              setAlignTick((tick) => tick + 1);
            }}
          >
            {option.label}
          </button>
        );
      })}
      <div style={{ height: SIDE_PAD }} />
    </div>
  );
}

/** 가운데 한 줄이 선택된 세로 휠. 열마다 값 목록을 넘긴다. */
function WheelPicker({ columns, className }: WheelPickerProps) {
  return (
    <div data-vaul-no-drag className={cn('bg-bg-50 radius-r3 relative flex overflow-hidden p-2', className)}>
      <div className='border-line-200 pointer-events-none absolute top-1/2 right-2 left-2 z-0 h-9 -translate-y-1/2 rounded-2xl border bg-white' />
      {columns.map((column) => (
        <WheelColumn key={column.id} {...column} />
      ))}
    </div>
  );
}

export { WheelPicker };
export type { WheelPickerColumn, WheelPickerOption, WheelPickerProps };
