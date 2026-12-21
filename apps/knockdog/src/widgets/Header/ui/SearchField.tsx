'use client';

import { Icon, TextField, TextFieldInput } from '@knockdog/ui';
import { useEffect, useRef } from 'react';

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  autoFocus?: boolean;
  variant?: 'header' | 'outlined';
};

function SearchField({
  value,
  onChange,
  onSubmit,
  placeholder = '업체 또는 주소를 검색하세요',
  maxLength,
  autoFocus = true,
  variant = 'header',
}: SearchFieldProps) {
  const isOutlined = variant === 'outlined';
  const searchInputRef = useRef<HTMLInputElement>(null);

  // 자동 포커스 처리
  useEffect(() => {
    if (autoFocus) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
    }
  }, [autoFocus]);

  const handleSubmit = () => {
    searchInputRef.current?.blur();
    onSubmit?.(value);
  };

  const handleClear = () => {
    onChange('');
  };

  return (
    <div className={isOutlined ? 'relative w-full min-w-0' : 'relative mr-4 min-w-0 flex-1'}>
      <TextField
        prefix={<Icon icon='Search' className={isOutlined ? 'text-text-secondary size-[18px]' : 'size-x6 text-fill-secondary-700'} />}
        className={
          isOutlined
            ? 'border-line-100 radius-r5 bg-bg-0 h-[52px] min-w-0 px-4'
            : 'bg-fill-secondary-50 h-x12 min-w-0 border-0'
        }
      >
        <TextFieldInput
          ref={searchInputRef}
          className={
            isOutlined
              ? 'body1-medium text-text-primary caret-text-accent placeholder:text-primitive-neutral-500 h-full min-w-0 flex-1 pr-8 outline-none [&::-webkit-search-cancel-button]:appearance-none'
              : undefined
          }
          type='search'
          placeholder={placeholder}
          maxLength={maxLength}
          aria-label='검색어 입력'
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              handleSubmit();
            }
          }}
        />
        {value && (
          <button
            type='button'
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
            aria-label='검색 결과 초기화'
            className='absolute top-1/2 right-4 flex -translate-y-1/2 cursor-pointer items-center justify-center'
          >
            <Icon icon='DeleteInput' className='size-x5 text-primitive-neutral-700' />
          </button>
        )}
      </TextField>
    </div>
  );
}

export default SearchField;
