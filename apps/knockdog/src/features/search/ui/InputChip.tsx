import { Icon } from '@knockdog/ui';

interface InputChipProps {
  name: string;
  onClick?: () => void;
  onRemove: () => void;
}

export function InputChip({ name, onClick, onRemove }: InputChipProps) {
  return (
    <div
      className='pl-x3 pr-x2 gap-x1 border-line-200 radius-full flex h-[38px] items-center border-[1.4]'
    >
      <button type='button' onClick={onClick} className='body2-regular text-text-primary h-full cursor-pointer'>{name}</button>
      <button onClick={onRemove} aria-label={`${name} 삭제`} type='button' className='flex cursor-pointer items-center justify-center'>
        <Icon icon='Close' className='size-x5 text-fill-secondary-400' />
      </button>
    </div>
  );
}
