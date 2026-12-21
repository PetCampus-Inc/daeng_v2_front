'use client';

import { DogServiceSection } from './DogServiceSection';
import { SwipeCarousel } from './SwipeCarousel';
import { Table } from './Table';
import { createPricingSlides, createDistanceSlides, createOperatingScheduleSlide } from '@features/compare';
import type { KindergartenComparison, ReferencePointType } from '@entities/compare';

interface CompareCompleteTabsProps {
  left: KindergartenComparison;
  right: KindergartenComparison;
  referencePointOptions: { value: ReferencePointType; label: string }[];
  referencePointIndex: number;
  onReferencePointChange: (value: ReferencePointType) => void;
}

function CompareCompleteTabs({
  left, right, referencePointOptions, referencePointIndex, onReferencePointChange,
}: CompareCompleteTabsProps) {
  const distanceSlides = createDistanceSlides(left, right, referencePointOptions);

  return (
    <div className='flex flex-col gap-5 px-4 pt-3 pb-10'>
      <SwipeCarousel title='이용요금' slides={createPricingSlides(left, right)} />
      <DogServiceSection leftService={left.serviceTags ?? left.service} rightService={right.serviceTags ?? right.service} />
      {distanceSlides.length > 0 ? (
        <SwipeCarousel
          title='거리 비교'
          slides={distanceSlides}
          activeIndex={referencePointIndex}
          onIndexChange={(index) => {
            const option = referencePointOptions[index];
            if (option) onReferencePointChange(option.value);
          }}
        />
      ) : (
        <Table title='거리 비교' rows={[{ label: '거리', left: { value: '-' }, right: { value: '-' } }]} />
      )}
      <Table title='운영 시간 비교' rows={createOperatingScheduleSlide(left, right)} />
    </div>
  );
}

export { CompareCompleteTabs };
