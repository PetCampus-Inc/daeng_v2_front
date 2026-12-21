import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import type { ProductType } from '@entities/pricing';
import { PRODUCT_TYPE_MAP_LIST } from '@entities/pricing';

const EMPTY_TEXT = '아직 등록된 정보가 없어요';

interface ProductTypeSectionProps {
  productType: ProductType[];
}

/**
 * 상품 유형 섹션. 횟수권·정기권·멤버십 3종을 항상 보여 주고, 등록되지 않은 유형은 회색으로 표시한다.
 * 표시용이라 누를 수 없다. 하나도 등록되지 않았으면 빈 상태 박스를 보여 준다.
 */
const ProductTypeSection = ({ productType }: ProductTypeSectionProps) => {
  return (
    <section className='gap-x3 flex flex-col'>
      <h3 className='body1-bold text-text-primary'>상품 유형</h3>
      {productType.length === 0 ? (
        <div className='bg-bg-50 radius-r2 py-x4 flex justify-center'>
          <span className='body2-regular text-fill-secondary-500'>{EMPTY_TEXT}</span>
        </div>
      ) : (
        <ul className='gap-x4 flex'>
          {PRODUCT_TYPE_MAP_LIST.map(({ code, name }) => {
            const isRegistered = productType.includes(code);

            return (
              <li key={code} className='gap-x1 flex items-center'>
                <Icon
                  icon='Check'
                  className={cn('size-x4 shrink-0', isRegistered ? 'text-text-accent' : 'text-text-caption')}
                  aria-hidden
                />
                <span className={cn('label-medium', isRegistered ? 'text-text-primary' : 'text-text-caption')}>
                  {name}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export { ProductTypeSection };
