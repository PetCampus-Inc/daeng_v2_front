import type { CellData } from '@entities/compare';

interface RowProps {
  label: string;
  left: CellData;
  right: CellData;
  index: number;
  startWithWhite?: boolean;
}

function Row({ label, left, right, index, startWithWhite = false }: RowProps) {
  const isGray = startWithWhite ? index % 2 === 1 : index % 2 === 0;

  return (
    <div
      className={`grid min-h-14 grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)] ${isGray ? 'bg-primitive-neutral-50' : ''}`}
    >
      <div className='flex min-w-0 flex-col items-center justify-center gap-0.5 px-2 py-4'>
        <div className='body1-bold text-center text-black'>{left.value}</div>
        {left.detail && <div className='body2-regular w-full truncate text-center text-black'>{left.detail}</div>}
      </div>
      <div className='flex items-center justify-center py-2.5'>
        <div className='body2-semibold text-text-secondary shrink-0 text-center leading-[18px] whitespace-pre'>
          {label}
        </div>
      </div>
      <div className='flex min-w-0 flex-col items-center justify-center gap-0.5 px-2 py-4'>
        <div className='body1-bold text-center text-black'>{right.value}</div>
        {right.detail && <div className='body2-regular w-full truncate text-center text-black'>{right.detail}</div>}
      </div>
    </div>
  );
}

export { Row };
