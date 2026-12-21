import {
  ALL_SERVICE_MAP,
  type DogBreed,
  type DogService,
  type DogSafetyFacility,
  type VisitorAmenity,
} from '@entities/kindergarten';

type ServiceTagCode = DogBreed | DogService | DogSafetyFacility | VisitorAmenity;

interface ServiceTagBadgeProps {
  code: ServiceTagCode;
}

/**
 * 서비스 태그 칩 (Figma: V4/Selection/Filter Chip). 표시용이라 누를 수 없다.
 * 이름이 등록되지 않은 코드는 그리지 않는다.
 */
const ServiceTagBadge = ({ code }: ServiceTagBadgeProps) => {
  const label = ALL_SERVICE_MAP[code];
  if (!label) return null;

  return (
    <span className='bg-fill-secondary-0 border-line-200 radius-full body2-semibold text-text-secondary px-x3 py-x2 inline-flex items-center border-[1.4px] border-solid whitespace-nowrap'>
      {label}
    </span>
  );
};

export { ServiceTagBadge };
export type { ServiceTagCode, ServiceTagBadgeProps };
