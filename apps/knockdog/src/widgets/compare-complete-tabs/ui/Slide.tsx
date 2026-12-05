import { RowList } from './RowList';
import type { SlideProps } from '@entities/compare';

function Slide({ type, rows }: SlideProps) {
  return (
    <div className='min-w-full'>
      <div className='bg-primitive-neutral-50 flex h-10 items-center justify-center px-10'>
        <span className='body2-semibold text-primitive-neutral-700'>{type}</span>
      </div>
      <RowList rows={rows} startWithWhite />
    </div>
  );
}

export { Slide };
