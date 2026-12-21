import { Title } from './Title';
import { createDogServiceComparison } from '@features/compare';
import { TOTAL_SERVICE_MAP } from '@features/compare/model/constants/dog-service';

interface DogServiceSectionProps {
  leftService?: string[];
  rightService?: string[];
}

function getServiceLabel(code: string) {
  return TOTAL_SERVICE_MAP[code as keyof typeof TOTAL_SERVICE_MAP] ?? code;
}

function DogServiceSection({ leftService = [], rightService = [] }: DogServiceSectionProps) {
  const { leftOnly, rightOnly, common } = createDogServiceComparison(
    leftService,
    rightService,
    Object.keys(TOTAL_SERVICE_MAP)
  );

  return (
    <section>
      <Title>제공 서비스 및 시설</Title>
      <div className='border-line-100 text-text-secondary body2-semibold overflow-hidden border'>
        <h3 className='bg-primitive-neutral-50 text-primitive-neutral-700 py-2.5 text-center'>공통 제공</h3>
        <div className='flex flex-wrap gap-x-1 gap-y-2 px-3 py-5'>
          {common.length ? (
            common.map((code) => (
              <span key={code} className='border-line-200 rounded-full border-[1.4px] px-3 py-2'>
                {getServiceLabel(code)}
              </span>
            ))
          ) : (
            <span className='w-full text-center'>-</span>
          )}
        </div>
        <h3 className='bg-primitive-neutral-50 text-primitive-neutral-700 py-2.5 text-center'>단독제공</h3>
        {Array.from({ length: Math.max(1, leftOnly.length, rightOnly.length) }, (_, index) => (
          <div
            key={index}
            className='divide-line-100 even:bg-primitive-neutral-50 grid min-h-13 grid-cols-2 divide-x text-center'
          >
            <span className='flex items-center justify-center px-2 py-3'>
              {leftOnly[index] ? getServiceLabel(leftOnly[index]) : index === 0 ? '-' : ''}
            </span>
            <span className='flex items-center justify-center px-2 py-3'>
              {rightOnly[index] ? getServiceLabel(rightOnly[index]) : index === 0 ? '-' : ''}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export { DogServiceSection };
