import type { RefObject } from 'react';
import { IconButton, TextField, TextFieldInput } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface NearbySearchBarProps {
  value: string;
  onBack: () => void;
  onClear: () => void;
  onChange?: (value: string) => void;
  onOpen?: () => void;
  onSubmit?: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}

const NearbySearchBar = ({ value, onBack, onClear, onChange, onOpen, onSubmit, inputRef }: NearbySearchBarProps) => (
  <form
    role='search'
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit?.();
    }}
  >
    <TextField
      prefix={<IconButton type='button' icon='ChevronLeft' aria-label='뒤로가기' onClick={onBack} className='size-[18px] shrink-0' iconClassName='size-[18px] text-text-secondary' />}
      suffix={value && (
        <IconButton
          type='button'
          icon={onOpen ? 'Close' : 'DeleteInput'}
          aria-label='검색어 지우기'
          className='size-[18px]'
          iconClassName='size-[18px] text-text-tertiary'
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClear}
        />
      )}
      className={cn(
        'radius-r5 h-[52px]',
        onOpen
          ? 'bg-bg-0 border-line-200 focus-within:border-line-200'
          : 'bg-fill-secondary-100 border-line-100 focus-within:border-line-100'
      )}
    >
      <TextFieldInput
        ref={inputRef}
        type='search'
        enterKeyHint='search'
        placeholder='업체 또는 주소를 검색하세요'
        aria-label='검색어 입력'
        className='body1-medium text-text-primary min-w-0 flex-1 outline-none [&::-webkit-search-cancel-button]:appearance-none'
        autoFocus={!onOpen}
        value={value}
        readOnly={!!onOpen}
        onClick={onOpen}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          if (event.nativeEvent.isComposing) event.preventDefault();
          else if (onOpen) {
            event.preventDefault();
            onOpen();
          }
        }}
      />
    </TextField>
  </form>
);

export { NearbySearchBar };
