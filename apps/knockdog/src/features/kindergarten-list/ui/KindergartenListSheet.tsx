import React, { type ComponentProps, useRef, useState } from 'react';
import { RemoveScroll } from 'react-remove-scroll';
import { cn } from '@knockdog/ui/lib';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { useBottomSheetSnapIndex, useIsomorphicLayoutEffect } from '@shared/lib';

const MID_SNAP_HEIGHT = 252;
const SNAP_POINTS = [80, MID_SNAP_HEIGHT, 1];
const SEARCH_SNAP_POINTS = [113, 320, 1];

interface KindergartenListSheetProps {
  searchResult?: boolean;
  fabSlot: React.ReactNode;
  children: React.ReactNode;
  addressGroupCount?: number;
  onCollapse?: () => void;
  hidden?: boolean;
}

export function KindergartenListSheet({ fabSlot, children, searchResult = false, addressGroupCount, onCollapse, hidden }: KindergartenListSheetProps) {
  const { snapIndex, setSnapIndex, isFullExtended } = useBottomSheetSnapIndex();

  const snapPoints = searchResult ? SEARCH_SNAP_POINTS : SNAP_POINTS;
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
      className={cn(
        'pointer-events-none absolute bottom-0 w-full overflow-hidden',
        searchResult ? 'h-[calc(100%-77px-var(--safe-area-inset-top,0px))]' : 'h-[calc(100%-18px-var(--safe-area-inset-top,0px))]'
      )}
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
              'pointer-events-auto absolute inset-x-0 flex h-full max-h-none flex-col rounded-t-[24px] shadow-[0px_-2px_10px] shadow-black/6 focus-visible:outline-none',
              hidden && 'hidden',
              isFullExtended && (searchResult ? 'shadow-none' : 'shadow-[0_-4px_16px] shadow-black/10')
            )}
          >
            {!isFullExtended && fabSlot}
            {(!searchResult || !isFullExtended) && <div className='flex h-7 shrink-0 justify-center pt-x3'>
              <BottomSheet.Handle className='m-0 h-[5px] w-9 bg-primitive-neutral-400' />
            </div>}
            <BottomSheet.Title className='sr-only'>
              {addressGroupCount == null ? '강아지 유치원 목록' : `이 건물 유치원 ${addressGroupCount}곳`}
            </BottomSheet.Title>
            <div className={cn('min-h-0', snapIndex === 1 ? searchResult ? 'h-[292px] shrink-0' : 'h-[224px] shrink-0' : 'flex-1')}>
              {children}
            </div>
          </BottomSheet.Body>
        </RemoveScroll>
      </BottomSheet.Root>
    </div>
  );
}
