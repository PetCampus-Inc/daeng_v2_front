import { type ComponentProps } from 'react';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { cn } from '@knockdog/ui/lib';
import { motion, type MotionValue } from 'framer-motion';
import { RemoveScroll } from 'react-remove-scroll';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import type { KindergartenMain } from '@entities/kindergarten';
import { KindergartenCard } from './KindergartenCard';
import { KindergartenDetail } from './KindergartenDetail';

type BottomSheetSnapPoint = ComponentProps<typeof BottomSheet.Root>['activeSnapPoint'];

interface KindergartenItemSheetContentProps {
  displayData?: KindergartenMain;
  activeSnapPoint: BottomSheetSnapPoint;
  setActiveSnapPoint: (snapPoint: BottomSheetSnapPoint) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  visibleOpacity: MotionValue<number>;
  hiddenOpacity: MotionValue<number>;
  cardY: MotionValue<number>;
  detailY: MotionValue<number>;
  scaleUp: MotionValue<number>;
  scaleDown: MotionValue<number>;
  /** 위치 권한이 허용돼 거리를 보여줄 수 있는지 */
  showDistance: boolean;
  onBookmarkClick: (id: string, bookmarked: boolean) => void;
  onPhoneCall: () => void;
  onShare: () => void;
  onClose: () => void;
}

export function KindergartenItemSheetContent({
  displayData,
  activeSnapPoint,
  setActiveSnapPoint,
  activeTab,
  setActiveTab,
  visibleOpacity,
  hiddenOpacity,
  cardY,
  detailY,
  scaleUp,
  scaleDown,
  showDistance,
  onBookmarkClick,
  onPhoneCall,
  onShare,
  onClose,
}: KindergartenItemSheetContentProps) {
  if (!displayData) {
    return (
      <>
        <BottomSheet.Handle />
        <BottomSheet.Title className='sr-only'>강아지 유치원 상세 정보</BottomSheet.Title>
        <div className='flex h-full w-full flex-col items-center justify-center'>
          <DelayedLoadingSpinner isLoading layout='inline' />
        </div>
      </>
    );
  }

  return (
    <>
      <motion.div
        className={cn(
          'top-0 left-0 h-fit w-full',
          activeSnapPoint === 1 ? 'pointer-events-none absolute opacity-0' : 'relative'
        )}
        style={{
          opacity: visibleOpacity,
          y: cardY,
          scale: scaleDown,
        }}
      >
        <BottomSheet.Handle className='bg-fill-secondary-300 mb-x4_5 h-1' />
        <BottomSheet.Title className='sr-only'>강아지 유치원 상세 정보</BottomSheet.Title>
        <KindergartenCard
          {...displayData}
          showDistance={showDistance}
          onBookmarkClick={onBookmarkClick}
          onPhoneCall={onPhoneCall}
          onShare={onShare}
          onClose={onClose}
          setActiveSnapPoint={setActiveSnapPoint}
          setActiveTab={setActiveTab}
        />
      </motion.div>

      <RemoveScroll forwardProps noIsolation enabled={activeSnapPoint === 1}>
        <motion.div
          className={cn(
            'pointer-events-none h-full bg-white',
            activeSnapPoint === 1 ? 'pointer-events-auto relative w-full' : 'absolute inset-0'
          )}
          style={{
            opacity: hiddenOpacity,
            y: detailY,
            scale: scaleUp,
          }}
        >
          <KindergartenDetail
            {...displayData}
            onBookmarkClick={onBookmarkClick}
            onPhoneCall={onPhoneCall}
            onShare={onShare}
            onClose={onClose}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        </motion.div>
      </RemoveScroll>
    </>
  );
}
