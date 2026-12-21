'use client';

import { useParams } from 'next/navigation';
import {
  ExternalLinksCard,
  LocationSection,
  OperationHoursSection,
  ServiceTagSections,
  useKindergartenBasicQuery,
} from '@features/kindergarten-basic';
import { ChecklistBanner } from '@features/checklist';
import { formatInfoUpdatedDate } from '@entities/kindergarten';
import { useStackNavigation } from '@shared/lib/bridge';

interface BasicSectionProps {
  kindergartenId?: string;
}

function BasicSection({ kindergartenId }: BasicSectionProps) {
  const params = useParams<{ id: string }>();
  const id = kindergartenId ?? params?.id;
  const { push } = useStackNavigation();

  if (!id) throw new Error('Company ID is required for basic section');

  const { data: kindergartenBasic, isPending } = useKindergartenBasicQuery(id);

  const {
    dogBreeds,
    dogServices,
    dogSafetyFacilities,
    operationTimes,
    visitorAmenities,
    lastUpdatedAt,
    roadAddress,
    coord,
    homepageUrl,
    instagramUrl,
    youtubeUrl,
    blogUrl,
  } = kindergartenBasic || {};

  // 응답이 오기 전에 '아직 등록된 정보가 없어요' 같은 빈 상태가 먼저 보이지 않게 한다 (조회가 실패하면 빈 상태를 보여 준다)
  if (isPending) return null;

  return (
    <div className='gap-x8 px-x4 pt-x6 pb-x8 flex flex-col'>
      {/* 운영시간 — 값이 없는 줄은 '정보 없음', 전부 없으면 빈 상태 */}
      <OperationHoursSection operationTimes={operationTimes} />
      {/* 이용 가능 크기·서비스 유형·돌봄 환경·안전·시설·편의 — 등록된 항목만, 없는 섹션은 숨김 */}
      <ServiceTagSections
        dogBreeds={dogBreeds}
        dogServices={dogServices}
        dogSafetyFacilities={dogSafetyFacilities}
        visitorAmenities={visitorAmenities}
      />
      {/* 위치 */}
      {roadAddress && <LocationSection address={roadAddress} coord={coord} />}
      {/* 웹사이트 · SNS — 유효 URL 없으면 섹션 미노출 */}
      <ExternalLinksCard
        homepageUrl={homepageUrl}
        instagramUrl={instagramUrl}
        youtubeUrl={youtubeUrl}
        blogUrl={blogUrl}
      />
      {/* 최종 정보 업데이트 */}
      <div className='flex items-center justify-between'>
        <div className='gap-x0_5 flex flex-col'>
          <span className='body2-semibold text-text-primary'>최종 정보 업데이트</span>
          {lastUpdatedAt && (
            <span className='caption1-regular text-fill-secondary-500'>{formatInfoUpdatedDate(lastUpdatedAt)}</span>
          )}
        </div>
        <button
          type='button'
          onClick={() =>
            push({
              pathname: `/kindergarten/${id}/report-info-update`,
            })
          }
          className='label-medium text-text-accent'
        >
          정보 수정 제보하기
        </button>
      </div>
      {/* 상담 체크리스트 — 저장된 게 없으면 작성 화면, 있으면 저장된 체크리스트 화면(S-09)으로 이동 */}
      <ChecklistBanner kindergartenId={id} />
    </div>
  );
}

export { BasicSection };
