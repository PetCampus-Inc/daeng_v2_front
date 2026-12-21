import { CARE_ENVIRONMENT_CODES, SERVICE_TYPE_CODES } from '../config/serviceTagGroups';
import { InfoSection } from './InfoSection';
import { type ServiceTagCode, ServiceTagBadge } from './ServiceTagBadge';
import { type IconTitleProps } from './IconTitle';
import { ALL_SERVICE_MAP, type KindergartenBasic } from '@entities/kindergarten';

interface ServiceTagSectionsProps {
  dogBreeds?: KindergartenBasic['dogBreeds'] | null;
  dogServices?: KindergartenBasic['dogServices'] | null;
  dogSafetyFacilities?: KindergartenBasic['dogSafetyFacilities'] | null;
  visitorAmenities?: KindergartenBasic['visitorAmenities'] | null;
  /** 등록된 항목이 없는 섹션에 보여 줄 문구. 없으면 그 섹션을 숨긴다. */
  emptyText?: string;
}

interface ServiceTagGroup {
  id: string;
  icon: IconTitleProps['icon'];
  title: string;
  codes: ServiceTagCode[];
}

/**
 * 세부 정보 칩 섹션(이용 가능 크기·서비스 유형·돌봄 환경·안전·시설·편의).
 * 이름이 등록된 항목만 칩으로 보여 주고, 항목이 없는 섹션은 숨긴다. 칩은 표시용이다.
 */
const ServiceTagSections = ({
  dogBreeds,
  dogServices,
  dogSafetyFacilities,
  visitorAmenities,
  emptyText,
}: ServiceTagSectionsProps) => {
  const groups: ServiceTagGroup[] = [
    { id: 'size', icon: 'Dog', title: '이용 가능 크기', codes: dogBreeds ?? [] },
    {
      id: 'service',
      icon: 'Heart',
      title: '서비스 유형',
      codes: (dogServices ?? []).filter((code) => SERVICE_TYPE_CODES.includes(code)),
    },
    {
      id: 'care',
      icon: 'Hand',
      title: '돌봄 환경',
      codes: (dogServices ?? []).filter((code) => CARE_ENVIRONMENT_CODES.includes(code)),
    },
    { id: 'safety', icon: 'Safety', title: '안전·시설', codes: dogSafetyFacilities ?? [] },
    { id: 'amenity', icon: 'Visitor', title: '편의', codes: visitorAmenities ?? [] },
  ];

  return (
    <>
      {groups.map(({ id, icon, title, codes }) => {
        const labeledCodes = codes.filter((code) => ALL_SERVICE_MAP[code]);
        if (labeledCodes.length === 0 && !emptyText) return null;

        return (
          <InfoSection key={id} icon={icon} title={title}>
            {labeledCodes.length > 0 ? (
              <div className='flex flex-wrap gap-x-x2 gap-y-x2_5'>
                {labeledCodes.map((code) => (
                  <ServiceTagBadge key={code} code={code} />
                ))}
              </div>
            ) : (
              <span className='body1-regular text-text-tertiary'>{emptyText}</span>
            )}
          </InfoSection>
        );
      })}
    </>
  );
};

export { ServiceTagSections };
