'use client';

import { Tabs, TabsList, TabsTrigger, TabsContent, Divider } from '@knockdog/ui';
import { useCallback, useState } from 'react';

import { ReviewSection } from './ReviewSection';
import { PricingSection } from './PricingSection';
import { BasicSection } from './BasicSection';
import { KindergartenNearSection } from './KindergartenNearSection';
import { useTabScrollAlignment } from '../model/useTabScrollAlignment';

const DEFAULT_TAB = '기본정보';
/** 탭 값 목록. 주소의 `?tab=` 값이 여기에 없으면(예: 없어진 '메모' 탭) 기본정보 탭으로 본다 */
const TAB_VALUES = ['기본정보', '요금', '후기'];

/** 선택된 탭 글자는 text-primary, 선택되지 않은 탭 글자는 fill-secondary-500(#8c8c94) (이 화면 탭에만 적용) */
const TAB_TRIGGER_CLASS_NAME = 'text-fill-secondary-500 data-[state=active]:text-text-primary';

interface KindergartenTabsProps {
  kindergartenId?: string;
  schoolId?: number | string | null;
  scrollableDivRef?: React.RefObject<HTMLDivElement | null>;
  showNearSection?: boolean;
  hideDetailTabs?: boolean;
  /** 탭이 스크롤 영역 위에 고정될 때 위쪽에 비워 둘 높이(px). 상단 헤더가 있을 때 헤더 높이를 넘긴다 */
  stickyOffset?: number;
  value?: string;
  onValueChange?: (value: string) => void;
}

function KindergartenTabs({
  kindergartenId,
  schoolId,
  scrollableDivRef,
  showNearSection = true,
  hideDetailTabs = false,
  stickyOffset = 0,
  value,
  onValueChange,
}: KindergartenTabsProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(DEFAULT_TAB);
  const isControlled = value !== undefined;
  const requestedTab = isControlled ? value : uncontrolledValue;
  const activeTab = TAB_VALUES.includes(requestedTab) ? requestedTab : DEFAULT_TAB;

  const setActiveTab = useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [isControlled, onValueChange]
  );

  const { tabsRef, spacerRef, scrollToTabs } = useTabScrollAlignment(scrollableDivRef, activeTab, stickyOffset);

  if (hideDetailTabs) {
    return showNearSection ? (
      <>
        <Divider size='thick' className='mb-12' />
        <KindergartenNearSection kindergartenId={kindergartenId} />
      </>
    ) : null;
  }

  return (
    <>
      <Tabs value={activeTab} onValueChange={setActiveTab} ref={tabsRef}>
        <TabsList scrollable className='sticky z-101 bg-white' style={{ top: stickyOffset }}>
          <TabsTrigger value='기본정보' className={TAB_TRIGGER_CLASS_NAME}>
            기본정보
          </TabsTrigger>
          <TabsTrigger value='요금' className={TAB_TRIGGER_CLASS_NAME}>
            요금
          </TabsTrigger>
          <TabsTrigger value='후기' className={TAB_TRIGGER_CLASS_NAME}>
            후기
          </TabsTrigger>
        </TabsList>
        <TabsContent value='기본정보'>
          <BasicSection kindergartenId={kindergartenId} />
          {showNearSection && (
            <>
              <Divider size='thick' className='mb-12' />
              <KindergartenNearSection kindergartenId={kindergartenId} />
            </>
          )}
        </TabsContent>
        <TabsContent value='요금'>
          <PricingSection kindergartenId={kindergartenId} />
        </TabsContent>
        <TabsContent value='후기'>
          <ReviewSection kindergartenId={kindergartenId} schoolId={schoolId} onScrollTop={scrollToTabs} />
        </TabsContent>
      </Tabs>
      {/* 동적 여백: 스크롤 가능 범위가 부족할 때 필요한 최소 여백만 추가 */}
      <div ref={spacerRef} />
    </>
  );
}

export { KindergartenTabs };
