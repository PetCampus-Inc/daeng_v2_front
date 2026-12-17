'use client';

import { useLayoutEffect, useRef, type ChangeEvent } from 'react';

import { Textarea, TextareaInput } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

const LINE_HEIGHT_PX = 24;
const MAX_LINES = 2;

interface ShortMemoTextareaProps {
  value: string;
  maxLength: number;
  placeholder: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  readOnly?: boolean;
  showCounter?: boolean;
  maxLines?: number;
  variant?: 'default' | 'secondary';
}

/** 짧은 메모: 내용만큼 늘어나고 내부 스크롤 없음 */
function ShortMemoTextarea({
  value,
  maxLength,
  placeholder,
  onChange,
  onBlur,
  readOnly = false,
  showCounter = false,
  maxLines = MAX_LINES,
  variant = 'default',
}: ShortMemoTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const element = textareaRef.current;
    if (!element) return;

    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, LINE_HEIGHT_PX * maxLines)}px`;
  }, [maxLines, value]);

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onChange(event.target.value);
  };

  return (
    <Textarea variant={variant} className={cn('overflow-hidden', showCounter && 'flex flex-col gap-x8')}>
      <TextareaInput
        ref={textareaRef}
        value={value}
        rows={1}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={handleChange}
        onBlur={onBlur}
        readOnly={readOnly}
        spellCheck={false}
        className={cn('h-auto overflow-hidden', readOnly && 'text-text-secondary')}
        style={{ maxHeight: LINE_HEIGHT_PX * maxLines }}
      />
      {showCounter && !readOnly ? (
        <p className='body2-regular w-full shrink-0 text-right'>
          <span className='text-text-accent'>{value.length}</span>
          <span className='text-text-caption'>/{maxLength}</span>
        </p>
      ) : null}
    </Textarea>
  );
}

export { ShortMemoTextarea };
