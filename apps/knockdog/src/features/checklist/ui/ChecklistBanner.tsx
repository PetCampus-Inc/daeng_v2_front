'use client';

import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import { toAnsweredChecklistSections } from '@entities/checklist';
import { useUserStore } from '@entities/user';
import { navigateToLogin, useStackNavigation } from '@shared/lib/bridge';

import { useChecklistAnswersQuery } from '../api/useChecklistQuery';

interface ChecklistBannerProps {
  kindergartenId: string;
  className?: string;
}

/**
 * Figma ico_note (배너 안 24px 칸, 안쪽 14x18.4 컬러 메모지). 기존 Note 아이콘은 한 가지 색의 다른 모양이라 배너 안에서만 따로 그린다.
 */
function ChecklistBannerIcon() {
  return (
    <span className='bg-fill-primary-50 radius-r1 size-6 shrink-0' aria-hidden='true'>
      <svg width='24' height='24' viewBox='0 0 24 24' fill='none'>
        <g transform='translate(5 2)'>
          <rect y='2.396' width='14' height='16' rx='1.05' fill='#FFD6A6' />
          <rect x='2' y='6.99951' width='10' height='2' rx='0.525' fill='#FFB86E' />
          <rect x='2' y='10' width='8' height='2' rx='0.525' fill='#FFB86E' />
          <rect x='2' y='13.0005' width='7' height='2' rx='0.525' fill='#FFB86E' />
          <path
            d='M6.99854 0C7.73877 0 8.38318 0.403242 8.729 1.00098H9.99951C10.5516 1.00124 10.9995 1.44885 10.9995 2.00098V3.00098C10.9995 3.5531 10.5516 4.00071 9.99951 4.00098H3.99951C3.44723 4.00098 2.99951 3.55326 2.99951 3.00098V2.00098C2.99951 1.44869 3.44723 1.00098 3.99951 1.00098H5.26807C5.61389 0.403242 6.2583 0 6.99854 0Z'
            fill='#FF8E34'
          />
        </g>
      </svg>
    </span>
  );
}

/**
 * 기본정보 탭의 상담 체크리스트 배너 (Figma 기본정보 탭 6번 / C-06)
 * 저장된 체크리스트가 없으면 작성 화면으로, 있으면 저장된 상담 체크리스트 화면(S-09)으로 이동한다.
 * 로그인하지 않았으면(예전 메모 탭과 같게) 로그인 화면으로 보낸다.
 */
function ChecklistBanner({ kindergartenId, className }: ChecklistBannerProps) {
  const isLoggedIn = useUserStore((state) => !!state.user);
  const { push } = useStackNavigation();
  const { data: checklist, isLoading } = useChecklistAnswersQuery(kindergartenId, { enabled: isLoggedIn });

  // 체크리스트 미작성 시 API가 에러로 응답하는 경우도 '저장된 것 없음'으로 본다 (체크리스트 화면과 같은 기준)
  const hasSavedChecklist = toAnsweredChecklistSections(checklist).length > 0;

  /** 로그인 → 저장된 체크리스트 유무에 따라 S-09 또는 작성 화면으로 이동 */
  const handleClick = () => {
    if (!isLoggedIn) {
      navigateToLogin();
      return;
    }
    // @TODO: 화면 이동 경우 상수 이용할것
    push({
      pathname: hasSavedChecklist
        ? `/kindergarten/${kindergartenId}/saved-checklist`
        : `/kindergarten/${kindergartenId}/edit-checklist`,
    });
  };

  return (
    <button
      type='button'
      disabled={isLoading}
      className={cn(
        'bg-primitive-orange-50 radius-r3 gap-x3 p-x4 flex w-full cursor-pointer items-center overflow-hidden text-left',
        className
      )}
      onClick={handleClick}
    >
      <ChecklistBannerIcon />
      <span className='gap-x0_5 flex min-w-0 flex-1 flex-col'>
        <span className='body2-semibold text-text-primary truncate'>
          {hasSavedChecklist ? '저장된 상담 체크리스트가 있어요' : '상담 전에 체크리스트를 확인해 보세요'}
        </span>
        <span className='caption1-regular text-text-secondary truncate'>
          {hasSavedChecklist ? '상담 후 체크했던 내용을 다시 확인해보세요.' : '등록 요건, 성향 관리, 안전 관리 항목'}
        </span>
      </span>
      <Icon icon='ChevronRight' className='text-text-primary -m-0.5 size-6 shrink-0' />
    </button>
  );
}

export { ChecklistBanner };
export type { ChecklistBannerProps };
