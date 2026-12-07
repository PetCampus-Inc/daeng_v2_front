import { cn } from '@knockdog/ui/lib';
import type { ProductCategory, ProductItem } from '@entities/pricing';

const NO_VALUE_TEXT = '-';
const PRICE_INQUIRY_TEXT = '가격 문의';

interface ServicePriceTableProps {
  category: ProductCategory;
}

/**
 * 서비스 한 개의 이용요금 표. 열은 체중 / 횟수 / 가격이다.
 * 횟수가 없으면 '-', 가격이 없으면 '가격 문의'로 표시한다.
 */
const ServicePriceTable = ({ category }: ServicePriceTableProps) => {
  const renderRow = (product: ProductItem, index: number) => {
    return (
      <div
        key={`${product.weightSection}-${product.count}-${index}`}
        className='border-line-100 px-x3_5 flex items-start border-b py-[11px] last:border-b-0'
      >
        <span
          className={cn(
            'body2-regular min-w-0 flex-1',
            product.weightSection ? 'text-text-secondary' : 'text-text-caption'
          )}
        >
          {product.weightSection || NO_VALUE_TEXT}
        </span>
        <span
          className={cn(
            'body2-regular w-x14 shrink-0 text-right',
            product.count ? 'text-text-secondary' : 'text-text-caption'
          )}
        >
          {product.count || NO_VALUE_TEXT}
        </span>
        {product.price ? (
          <span className='label-semibold text-text-primary w-[110px] shrink-0 text-right'>{product.price}</span>
        ) : (
          <span className='body2-regular text-fill-secondary-500 w-[110px] shrink-0 text-right'>
            {PRICE_INQUIRY_TEXT}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className='gap-x2 flex flex-col'>
      <span className='body2-bold text-text-primary'>{category.productName}</span>
      <div className='border-line-200 radius-r2 overflow-hidden border'>
        <div className='bg-bg-50 border-line-200 px-x3_5 py-x2 label-medium text-fill-secondary-500 flex items-start border-b'>
          <span className='min-w-0 flex-1'>체중</span>
          <span className='w-x14 shrink-0 text-right'>횟수</span>
          <span className='w-[110px] shrink-0 text-right'>가격</span>
        </div>
        {category.products.map(renderRow)}
      </div>
    </div>
  );
};

interface ServicePriceSectionProps {
  productCategories: ProductCategory[];
}

/**
 * 서비스 및 이용요금 섹션. 등록된 서비스마다 표를 하나씩, 등록 순서대로(BE가 등록 순서로 내려 준다) 보여 준다.
 * 표시할 서비스가 없으면 빈 상태 박스를 보여 준다.
 */
const ServicePriceSection = ({ productCategories }: ServicePriceSectionProps) => {
  const filledCategories = productCategories.filter((category) => category.products.length > 0);

  if (filledCategories.length === 0) {
    return (
      <section className='gap-x3 flex flex-col'>
        <h3 className='body1-bold text-text-primary'>서비스 및 이용요금</h3>
        <div className='bg-bg-50 radius-r2 py-x5 gap-x0_5 flex flex-col items-center'>
          <span className='body2-regular text-fill-secondary-500'>아직 등록된 요금 정보가 없어요</span>
          <span className='caption1-regular text-text-caption'>정확한 요금은 유치원에 전화로 문의해 주세요</span>
        </div>
      </section>
    );
  }

  return (
    <section className='gap-x5 flex flex-col'>
      <div className='gap-x0_5 flex flex-col'>
        <h3 className='body1-bold text-text-primary'>서비스 및 이용요금</h3>
        <span className='caption1-regular text-fill-secondary-500'>정확한 금액은 유치원에 문의해 주세요</span>
      </div>
      {filledCategories.map((category, index) => (
        <ServicePriceTable key={`${category.productName}-${index}`} category={category} />
      ))}
    </section>
  );
};

export { ServicePriceSection };
