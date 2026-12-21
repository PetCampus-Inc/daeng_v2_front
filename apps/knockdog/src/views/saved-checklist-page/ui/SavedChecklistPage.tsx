'use client';

import { useParams } from 'next/navigation';

import { CheckListSection } from '@features/checklist';
import { useKindergartenMainQuery } from '@features/kindergarten-main';
import { FreeMemoSection } from '@features/memo';
import { Header } from '@widgets/Header';
import { isKindergartenId } from '@entities/kindergarten';
import { useBasePoint } from '@entities/user';

/** 기준점(현위치/집/회사) 미준비 시 거리 계산용 폴백 — 유치원 상세와 동일 */
const FALLBACK_COORD = { lng: 126.883439, lat: 37.511281 };

/**
 * 저장된 상담 체크리스트 화면 (Figma S-09)
 * 이 유치원에 저장한 상담 체크리스트와, 개편 전에 쓴 자유메모(레거시 메모)를 함께 보여준다.
 */
function SavedChecklistPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { coord } = useBasePoint();
  const { data: kindergartenMain } = useKindergartenMainQuery({
    id,
    lng: coord?.lng ?? FALLBACK_COORD.lng,
    lat: coord?.lat ?? FALLBACK_COORD.lat,
    enabled: isKindergartenId(id),
  });

  if (!id) throw new Error('Company ID is required for saved checklist page');

  return (
    <div className='flex h-full flex-col'>
      <Header className='shrink-0'>
        <Header.LeftSection>
          <Header.BackButton />
        </Header.LeftSection>
        <Header.Title>{kindergartenMain?.title}</Header.Title>
      </Header>
      <div className='min-h-0 flex-1 overflow-y-auto'>
        <div className='gap-x7 px-x4 pt-x3 pb-x8 flex flex-col'>
          <CheckListSection kindergartenId={id} />
          <FreeMemoSection kindergartenId={id} />
        </div>
      </div>
    </div>
  );
}

export { SavedChecklistPage };
