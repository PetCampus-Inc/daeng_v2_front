import React, { type ComponentProps, useMemo, useRef, useState } from 'react';
import { RemoveScroll } from 'react-remove-scroll';
import { cn } from '@knockdog/ui/lib';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { useBottomSheetSnapIndex, useIsomorphicLayoutEffect } from '@shared/lib';

// 최소 스냅포인트: 149px(바텀시트 최소 높이) + 68px(바텀바 높이)
// 최대 스냅포인트: 화면높이 - 64px(검색 헤더바 높이) - 16px (Handle 높이)
interface KindergartenListSheetProps {
  fabSlot: React.ReactNode;
  children: React.ReactNode;
  addressGroupCount?: number;
  onCollapse?: () => void;
  hidden?: boolean;
}

export function KindergartenListSheet({ fabSlot, children, addressGroupCount, onCollapse, hidden }: KindergartenListSheetProps) {
  const MIN_SNAP_POINT = 141;
  const snapPoints = useMemo(() => [MIN_SNAP_POINT, 0.5, 1], [MIN_SNAP_POINT]);
  const { snapIndex, setSnapIndex, isFullExtended } = useBottomSheetSnapIndex();

  const containerRef = useRef<HTMLDivElement>(null);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  const handleSnapChange = (newSnap: ComponentProps<typeof BottomSheet.Root>['activeSnapPoint']) => {
    if (newSnap == null) return;
    const index = snapPoints.findIndex((point) => point === newSnap);
    if (index !== -1) {
      setSnapIndex(index);
      if (index === 0) onCollapse?.();
    }
  };

  useIsomorphicLayoutEffect(() => {
    if (containerRef.current) {
      setContainer(containerRef.current);
    }
  }, [containerRef]);

  return (
    <div
      ref={containerRef}
      className='pointer-events-none absolute bottom-0 h-[calc(100%-var(--top-bar-height)-var(--safe-area-inset-top,0px))] w-full overflow-hidden'
    >
      <BottomSheet.Root
        defaultOpen
        dismissible={false}
        modal={false}
        snapPoints={snapPoints}
        activeSnapPoint={snapPoints[snapIndex] ?? snapPoints[0]}
        setActiveSnapPoint={handleSnapChange}
        container={container}
      >
        <RemoveScroll forwardProps noIsolation>
          <BottomSheet.Body
            data-testid='kindergarten-list-sheet'
            className={cn(
              'pointer-events-auto absolute inset-x-0 h-full max-h-[calc(100dvh-64px)] shadow-[0px_-2px_10px] shadow-black/6 focus-visible:outline-none',
              hidden && 'hidden',
              isFullExtended && 'rounded-none shadow-none'
            )}
          >
            {!isFullExtended && (
              <>
                {fabSlot}
                <BottomSheet.Handle className='mt-x3 mb-x1' />
              </>
            )}
            <BottomSheet.Title className='sr-only'>
              {addressGroupCount == null ? '강아지 유치원 목록' : `이 건물 유치원 ${addressGroupCount}곳`}
            </BottomSheet.Title>
            <div className={addressGroupCount != null && snapIndex === 1 ? 'h-[calc(50%-1.5rem)]' : 'h-full'}>
              {children}
            </div>
          </BottomSheet.Body>
        </RemoveScroll>
      </BottomSheet.Root>
    </div>
  );
}
