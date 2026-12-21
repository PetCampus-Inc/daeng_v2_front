'use client';

import { type ComponentProps, type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { cn } from '@knockdog/ui/lib';
import { motion, useTransform } from 'framer-motion';
import { useSheetDragProgress } from '../model/useViewportProgress';
import { FloatingPortal } from '@floating-ui/react';
import { KindergartenItemSheetContent } from './KindergartenItemSheetContent';
import { useKindergartenItemSheetActions } from '../model/useKindergartenItemSheetActions';
import { useKindergartenItemSheetData } from '../model/useKindergartenItemSheetData';
import { useIsLocationAllowed } from '../model/useIsLocationAllowed';
import type { KindergartenListItem } from '@entities/kindergarten';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { isNativeWebView, useSafeAreaInsets } from '@shared/lib';

const MIN_SNAP_POINT_OFFSET = 328;

export type BottomSheetSnapPoint = ComponentProps<typeof BottomSheet.Root>['activeSnapPoint'];

interface KindergartenItemSheetProps extends KindergartenListItem {
  isOpen: boolean;
  onClose: () => void;
  position: { lat: number; lng: number };
  /** 시트 위 16px 지점에 같이 올라오는 플로팅 버튼들. 시트를 끝까지 올리면 사라진다 */
  floatingButtons?: ReactNode;
}

export function KindergartenItemSheet({ position, isOpen, onClose, floatingButtons, ...item }: KindergartenItemSheetProps) {
  const { top } = useSafeAreaInsets();
  // 끝까지 올린 상세(S-02)는 상태바 바로 아래까지 올라오므로 상단 앱바 높이는 비우지 않는다.
  const MAX_SNAP_POINT_OFFSET = isNativeWebView() ? top : 0;

  const dynamicSnapPoints = useMemo(() => [{ type: 'content' as const, min: MIN_SNAP_POINT_OFFSET }, 1], []);
  const [activeSnapPoint, setActiveSnapPoint] = useState<BottomSheetSnapPoint>(dynamicSnapPoints[0] ?? null);
  const [activeTab, setActiveTab] = useState('기본정보');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const snapOffsetsRef = useRef<number[] | null>(null);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  const { viewRef, dragProgress } = useSheetDragProgress({
    minSnapPoint: MIN_SNAP_POINT_OFFSET,
    maxSnapPointOffset: MAX_SNAP_POINT_OFFSET,
    containerRef,
    snapOffsetsRef,
    enabled: isOpen,
  });

  const visibleOpacity = useTransform(dragProgress, [0, 1], [1, 0]);
  const hiddenOpacity = useTransform(dragProgress, [0, 1], [0, 1]);
  const cardY = useTransform(dragProgress, [0, 1], [0, 100]);
  const detailY = useTransform(dragProgress, [0, 1], [100, 0]);
  const scaleUp = useTransform(dragProgress, [0, 1], [0.8, 1]);
  const scaleDown = useTransform(dragProgress, [0, 1], [1, 0.8]);

  const isLocationAllowed = useIsLocationAllowed();
  const { displayData } = useKindergartenItemSheetData({ item, position });
  const { onBookmarkClick, onShare, onPhoneCall } = useKindergartenItemSheetActions({
    displayData,
    id: item.id,
    coords: position,
  });

  const setContainerRef = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node;
    setContainer(node);
  }, []);

  if (!isOpen) return null;

  return (
    <FloatingPortal root={document.getElementById('main')}>
      {/* 바텀시트 컨테이너 */}
      <div
        ref={setContainerRef}
        className='pointer-events-none absolute bottom-0 h-[calc(100%-var(--safe-area-inset-top,0px))] w-full overflow-hidden'
      >
        <BottomSheet.Root
          open={isOpen}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
          modal={false}
          snapPoints={dynamicSnapPoints}
          activeSnapPoint={activeSnapPoint}
          setActiveSnapPoint={setActiveSnapPoint}
          snapToSequentialPoint
          container={container}
          onSnapPointsResolved={(resolved) => {
            snapOffsetsRef.current = resolved;
          }}
        >
          <BottomSheet.Body
            ref={viewRef}
            className={cn(
              'pointer-events-auto absolute inset-x-0 top-0 z-50 max-h-full rounded-t-[28px] shadow-[0px_-4px_20px_0px] shadow-[#795f4f14]',
              activeSnapPoint === 1 ? 'h-full' : 'h-fit'
            )}
            style={{
              ['--initial-transform' as never]: `calc(100dvh - ${MAX_SNAP_POINT_OFFSET}px)`,
            }}
            onPointerDownOutside={(e) => {
              e.preventDefault();
              const target = e.target as Element;
              if (!target.closest('[data-kindergarten-image-viewer]')) {
                onClose();
              }
            }}
          >
            <BottomSheet.Title className='sr-only'>{displayData?.title}</BottomSheet.Title>

            {/* 플로팅 버튼: 시트 위 16px에 붙어 같이 움직이고, 끝까지 올리면 서서히 사라진다 */}
            {floatingButtons && (
              <motion.div
                className='pointer-events-none absolute inset-x-0 bottom-full h-0'
                style={{ opacity: visibleOpacity }}
              >
                {floatingButtons}
              </motion.div>
            )}

            {/* Visual Apron: 바텀시트 하단 gap을 가려주는 역할 */}
            <div aria-hidden='true' className='absolute top-[99%] left-0 h-dvh w-full bg-white' />

            <KindergartenItemSheetContent
              displayData={displayData}
              activeSnapPoint={activeSnapPoint}
              setActiveSnapPoint={setActiveSnapPoint}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              visibleOpacity={visibleOpacity}
              hiddenOpacity={hiddenOpacity}
              cardY={cardY}
              detailY={detailY}
              scaleUp={scaleUp}
              scaleDown={scaleDown}
              showDistance={isLocationAllowed}
              onBookmarkClick={onBookmarkClick}
              onPhoneCall={onPhoneCall}
              onShare={onShare}
              onClose={onClose}
            />
          </BottomSheet.Body>
        </BottomSheet.Root>
      </div>
    </FloatingPortal>
  );
}
