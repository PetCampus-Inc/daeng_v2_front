import type { KindergartenComparison, ReferencePointType, SlideProps } from '@entities/compare';
import { getTransitTime, getDistanceString, TRANSPORTATION_TYPE } from '@entities/compare';
import { getDirectionParticle } from '@shared/utils';

export function createDistanceSlides(
  left: KindergartenComparison | null,
  right: KindergartenComparison | null,
  referencePointOptions: { value: ReferencePointType; label: string }[]
): SlideProps[] {
  return referencePointOptions.map(({ value: refPoint, label: refPointLabel }) => {
    const directionParticle = getDirectionParticle(refPointLabel);

    const transportRows = (['WALKING', 'TRANSIT', 'DRIVING'] as const).map((transportType) => ({
      label: transportType === 'DRIVING' ? '차량' : TRANSPORTATION_TYPE[transportType],
      left: { value: getTransitTime(left, refPoint, transportType) },
      right: { value: getTransitTime(right, refPoint, transportType) },
    }));

    const distanceRow = {
      label: '거리',
      left: { value: getDistanceString(left, refPoint) },
      right: { value: getDistanceString(right, refPoint) },
    };

    return {
      type: `${refPointLabel}${directionParticle}부터`,
      rows: [...transportRows, distanceRow],
    };
  });
}
