import { useParams } from 'next/navigation';
import { ProductTypeSection, ServicePriceSection, PriceImageSlider, usePricingQuery } from '@features/pricing';
import { formatInfoUpdatedDate } from '@entities/kindergarten';
import { useStackNavigation } from '@shared/lib/bridge';

interface PricingSectionProps {
  kindergartenId?: string;
}

function PricingSection({ kindergartenId }: PricingSectionProps) {
  const params = useParams<{ id: string }>();
  const id = kindergartenId ?? params?.id;
  const { push } = useStackNavigation();

  if (!id) throw new Error('Company ID is required for pricing section');

  const { data: pricing, isLoading } = usePricingQuery(id);

  // 불러오는 중에 '등록된 정보가 없어요'가 잠깐 보이지 않도록 응답이 올 때까지 비워 둔다
  if (isLoading) return null;

  return (
    <div className='gap-x8 px-x4 pt-x6 pb-x8 flex flex-col'>
      {/* 상품 유형 — 3종 고정, 없으면 빈 상태 */}
      <ProductTypeSection productType={pricing?.productType ?? []} />
      {/* 서비스 및 이용요금 — 서비스마다 표 1개, 없으면 빈 상태 */}
      <ServicePriceSection productCategories={pricing?.productCategories ?? []} />
      {/* 가격표 이미지 — 없으면 섹션 숨김 */}
      <PriceImageSlider images={pricing?.priceImages ?? []} />
      {/* 최종 정보 업데이트 */}
      <div className='flex items-center justify-between'>
        <div className='gap-x0_5 flex flex-col'>
          <span className='body2-semibold text-text-primary'>최종 정보 업데이트</span>
          {pricing?.lastUpdatedAt && (
            <span className='caption1-regular text-fill-secondary-500'>
              {formatInfoUpdatedDate(pricing.lastUpdatedAt)}
            </span>
          )}
        </div>
        <button
          type='button'
          onClick={() => push({ pathname: `/kindergarten/${id}/report-info-update` })}
          className='label-medium text-text-accent'
        >
          정보 수정 제보하기
        </button>
      </div>
    </div>
  );
}

export { PricingSection };
