'use client';

import { ProductTypeSection, ServicePriceSection, PriceImageSlider, usePricingQuery } from '@features/pricing';
import { ownerMypageContent } from '@features/role-conversion';
import { formatLastUpdatedAt } from '@entities/owner-school';
import type { ProductType } from '@entities/pricing';

interface OwnerPricingView {
  productType: ProductType[];
  priceImages: string[];
  lastUpdatedAt: string;
}

interface OwnerPricingContentProps {
  /** SELECTED placeId. 있으면 place pricing API 조회 */
  kindergartenId?: string;
  /** MANUAL 등 placeId 없을 때 school profile 매핑 결과 */
  pricing?: OwnerPricingView | null;
}

function OwnerPricingContent({ kindergartenId, pricing }: OwnerPricingContentProps) {
  const { data: placePricing, isLoading } = usePricingQuery(kindergartenId ?? '', {
    enabled: Boolean(kindergartenId),
  });

  // 불러오는 중에 '등록된 정보가 없어요'가 잠깐 보이지 않도록 응답이 올 때까지 비워 둔다
  if (isLoading) return null;

  const productType = placePricing?.productType ?? pricing?.productType ?? [];
  const productCategories = placePricing?.productCategories ?? [];
  const priceImages = placePricing?.priceImages ?? pricing?.priceImages ?? [];
  const lastUpdatedAt = placePricing?.lastUpdatedAt ?? pricing?.lastUpdatedAt;

  return (
    <div className='gap-x8 px-x4 pt-x6 pb-x8 flex flex-col'>
      <ProductTypeSection productType={productType} />

      <ServicePriceSection productCategories={productCategories} />

      <PriceImageSlider images={priceImages} />

      <div className='flex flex-col gap-0.5'>
        <span className='body1-bold text-text-primary'>
          {ownerMypageContent.kindergartenEditLastUpdatedTitle}
        </span>
        <span className='body2-regular text-text-tertiary'>
          {formatLastUpdatedAt(lastUpdatedAt) || ownerMypageContent.noConfirmedInfoText}
        </span>
      </div>
    </div>
  );
}

export { OwnerPricingContent };
