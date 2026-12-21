import { Icon } from '@knockdog/ui';

interface ResearchFABProps {
  onClick?: () => void;
}

export function ResearchFAB({ onClick }: ResearchFABProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='px-x3.5 py-x2 radius-full gap-x1 bg-fill-secondary-700 text-text-primary-inverse body2-semibold flex h-9 cursor-pointer items-center whitespace-nowrap shadow-[0_2px_6px_#0000001f]'
    >
      <Icon icon='Reset' className='size-x4_5' />현 지도에서 검색
    </button>
  );
}
