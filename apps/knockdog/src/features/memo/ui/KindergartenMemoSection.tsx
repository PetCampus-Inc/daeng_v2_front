'use client';

import { useState } from 'react';

import { isLegacyMemo } from '@entities/memo';
import { useStackNavigation } from '@shared/lib/bridge';

import { useMemoQuery } from '../api/useMemoQuery';
import { useMemoSheet } from '../lib/useMemoSheet';
import { LegacyMemoBanner } from './LegacyMemoBanner';
import { MemoBox } from './MemoBox';

interface KindergartenMemoSectionProps {
  kindergartenId: string;
  /** 저장한 유치원인지. 저장하지 않았으면 아무것도 그리지 않는다 */
  isSaved: boolean;
  className?: string;
}

/**
 * 유치원 상세 정보 영역의 메모 영역 (S-02 A)
 * 저장 전: 없음 / 저장했고 메모 없음: 추가 안내 / 메모 있음: 1줄 말줄임 박스 / 레거시 메모: 안내 배너
 */
function KindergartenMemoSection({ kindergartenId, isSaved, className }: KindergartenMemoSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { push } = useStackNavigation();
  const { openMemoSheet } = useMemoSheet();
  const { data: memo } = useMemoQuery(kindergartenId, { enabled: isSaved });

  if (!isSaved || !memo) return null;

  if (isLegacyMemo(memo)) {
    // 저장된 상담 체크리스트 화면(S-09)으로 이동. 이 화면에서 개편 전 메모를 확인·삭제한다.
    return (
      <LegacyMemoBanner
        className={className}
        onClick={() => push({ pathname: `/kindergarten/${kindergartenId}/saved-checklist` })}
      />
    );
  }

  const handleMemoSheetOpen = () => {
    openMemoSheet(kindergartenId);
  };

  return (
    <MemoBox
      className={className}
      content={memo.content.trim()}
      isExpanded={isExpanded}
      onToggle={() => setIsExpanded((prev) => !prev)}
      onAdd={handleMemoSheetOpen}
      onEdit={handleMemoSheetOpen}
    />
  );
}

export { KindergartenMemoSection };
export type { KindergartenMemoSectionProps };
