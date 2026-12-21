import { useState } from 'react';
import { ActionButton } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import { NeighborSheet } from './NeighborSheet';

const SUGGESTIONS = ['🎂 오늘 내 생일', '🎂 가족된지 1주년', '산책 어디가지?', '오늘 미용했어요', '같이 놀 친구?'];
const FORBIDDEN_FORMAT =
  /\p{Nd}{5,}|@|[a-z][a-z0-9+.-]*:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|kr|co|io|me|ly|app|dev|xyz|info|biz)(?![a-z0-9])/iu;

interface NeighborBubbleSheetProps {
  name: string;
  isPending: boolean;
  serverError?: string;
  onChange: () => void;
  onClose: () => void;
  onSave: (content: string) => void;
}

const NeighborBubbleSheet = ({ name, isPending, serverError, onChange, onClose, onSave }: NeighborBubbleSheetProps) => {
  const [content, setContent] = useState('');
  const error = FORBIDDEN_FORMAT.test(content.normalize('NFKC'))
    ? '숫자 연속 입력, 링크, @는 쓸 수 없어요'
    : serverError;
  const handleChange = (value: string) => {
    setContent(Array.from(value).slice(0, 15).join(''));
    onChange();
  };

  return (
    <NeighborSheet
      title={`${name}의 말풍선`}
      description={
        <span style={content ? undefined : { fontFamily: '"Noto Sans KR", var(--font-suit)' }}>
          말풍선을 남기면 멍이웃이 킁킁으로 답해요
        </span>
      }
      layout='compose'
      isPending={isPending}
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!error && content.trim() && !isPending) onSave(content.normalize('NFKC').trim());
        }}
      >
        <div
          className={cn(
            'radius-r3 border-line-200 flex h-[58px] items-center gap-3 border pr-[11px] pl-[15px] group-data-[vaul-keyboard-compact]/neighbor-sheet:h-12',
            error && 'border-error'
          )}
        >
          <input
            type='text'
            className='body1-medium placeholder:text-text-caption min-w-0 flex-1 outline-none'
            aria-label='말풍선 내용'
            aria-invalid={!!error}
            placeholder='내용을 입력해주세요.'
            value={content}
            onChange={(event) => handleChange(event.target.value)}
          />
          <span className='body2-regular text-text-caption flex gap-0.5 tracking-[-0.084px]!'>
            <span className={content ? 'text-text-accent' : undefined}>{Array.from(content).length}</span>
            <span>/15</span>
          </span>
        </div>
        <p className={cn('caption1-regular text-text-tertiary mt-2 px-0.5 leading-[18px]!', error && 'text-error')}>
          {error || '말풍선은 24시간 동안 나타나요.'}
        </p>
        <div className='mt-8 mb-5 group-data-[vaul-keyboard-compact]/neighbor-sheet:mt-2 group-data-[vaul-keyboard-compact]/neighbor-sheet:mb-1'>
          <p className='caption1-semibold text-text-tertiary mb-2 px-0.5 leading-[18px]! group-data-[vaul-keyboard-compact]/neighbor-sheet:mb-1'>
            이런 내용은 어때요?
          </p>
          <div className='flex flex-wrap gap-2 group-data-[vaul-keyboard-compact]/neighbor-sheet:gap-1.5'>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type='button'
                aria-pressed={content === suggestion}
                className='border-line-200 text-text-secondary aria-pressed:border-line-accent aria-pressed:text-text-accent caption1-semibold rounded-full border-[1.5px] px-3 py-2 leading-[18px]!'
                onClick={() => handleChange(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <ActionButton
          type='submit'
          size='large'
          variant='primaryFill'
          className='w-full font-bold!'
          disabled={!content.trim() || !!error || isPending}
        >
          말풍선 남기기
        </ActionButton>
      </form>
    </NeighborSheet>
  );
};

export { NeighborBubbleSheet };
