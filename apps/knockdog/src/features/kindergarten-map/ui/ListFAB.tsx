import Image from 'next/image';
import { FloatingActionButton } from '@knockdog/ui';

export function ListFAB({ onClick }: { onClick: () => void }) {
  return (
    <FloatingActionButton
      label={
        <span className='gap-x1 inline-flex items-center'>
          <Image src='/images/search-show-list.svg' alt='' width={18} height={18} className='shrink-0' unoptimized />
          목록보기
        </span>
      }
      variant='neutralLight'
      className='h-9'
      onClick={onClick}
    />
  );
}
