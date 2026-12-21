import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { SegmentedControl, SegmentedControlItem, Switch } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import type { NeighborMap, NeighborPin, Radius } from '../api/neighbors';
import { NeighborPhoto } from './NeighborSheet';

import { BottomSheet } from '@shared/ui/bottom-sheet';

const COLLAPSED_HEIGHT = 126;
// 펼쳤을 때 늘어나는 핸들 높이 4px과 핸들·목록 여백 16px씩을 포함한다.
const EXPANDED_SPACING = 36;
const RADII = [1, 2, 3] as const;
const NEIGHBOR_PRIVACY = '멍이웃에는 동 단위의 대략적인 위치만 보여요';

interface NeighborProfileProps {
  pin: NeighborPin;
  neighborhood?: string | null;
  radius: Radius;
  onHide: () => void;
}

const NeighborProfile = ({ pin, neighborhood, radius, onHide }: NeighborProfileProps) => (
  <div className='border-line-100 flex items-start gap-3 border-b py-3'>
    <NeighborPhoto src={pin.pet.profileImage} className='size-[52px]' />
    <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
      <strong
        style={{ fontFamily: '"Noto Sans KR", var(--font-suit)' }}
        className='flex min-h-7 items-center text-lg leading-[26px] font-bold tracking-[-0.18px] break-words'
      >
        {pin.pet.name}
      </strong>
      <p
        className='text-text-tertiary text-xs leading-5 font-medium tracking-[-0.072px]'
        style={{ fontFamily: '"Noto Sans KR", var(--font-suit)' }}
      >
        {[neighborhood, `${radius}km`, '· 멍이웃에게 보이는 중'].filter(Boolean).join(' ')}
      </p>
    </div>
    <label className='caption1-regular text-text-secondary flex items-center gap-1 leading-[19px]! tracking-[-0.12px]!'>
      보여주기 <Switch pressed size='sm' aria-label='프로필 노출' onPressedChange={onHide} />
    </label>
  </div>
);

interface NeighborRosterProps {
  data?: NeighborMap;
  isLoading: boolean;
  isExpanded: boolean;
  radius: Radius;
  onHeightChange: (height: number) => void;
  onExpandedChange: (value: boolean) => void;
  onRadiusChange: (radius: Radius) => void;
  onHide: () => void;
  onBlock: (pin: NeighborPin) => void;
  onReport: (pin: NeighborPin) => void;
}

const NeighborRoster = ({
  data,
  isLoading,
  isExpanded,
  radius,
  onExpandedChange,
  onHeightChange,
  onRadiusChange,
  onHide,
  onBlock,
  onReport,
}: NeighborRosterProps) => {
  const [menuId, setMenuId] = useState<number | null>(null);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const [listHeight, setListHeight] = useState(0);
  const [isMoving, setIsMoving] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number>(0);
  const expandedHeight = COLLAPSED_HEIGHT + (list && listHeight > 0 ? listHeight + EXPANDED_SPACING : 0);
  const snapPoints = expandedHeight > COLLAPSED_HEIGHT ? [COLLAPSED_HEIGHT, expandedHeight] : [COLLAPSED_HEIGHT];

  useEffect(() => {
    if (!list) return;
    const observer = new ResizeObserver(() => setListHeight(list.offsetHeight));
    observer.observe(list);
    return () => observer.disconnect();
  }, [list]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const reportHeight = () => {
    const body = bodyRef.current;
    if (!container || !body) return;
    onHeightChange(Math.round(container.getBoundingClientRect().bottom - body.getBoundingClientRect().top));
  };

  const trackTransition = () => {
    cancelAnimationFrame(frameRef.current);
    const update = () => {
      reportHeight();
      if (bodyRef.current?.getAnimations().some((animation) => animation.playState === 'running')) {
        frameRef.current = requestAnimationFrame(update);
      } else {
        setIsMoving(false);
      }
    };
    frameRef.current = requestAnimationFrame(update);
  };

  return (
    <div ref={setContainer} className='[container-type:size] pointer-events-none absolute inset-0 z-10 overflow-hidden'>
      {container && (
        <BottomSheet.Root
          defaultOpen
          dismissible={false}
          modal={false}
          handleOnly
          container={container}
          snapPoints={snapPoints}
          activeSnapPoint={isExpanded ? expandedHeight : COLLAPSED_HEIGHT}
          setActiveSnapPoint={(point) => {
            setMenuId(null);
            onExpandedChange(point !== COLLAPSED_HEIGHT && point === expandedHeight);
          }}
          onDrag={() => {
            setIsMoving(true);
            reportHeight();
          }}
          onRelease={trackTransition}
        >
          <BottomSheet.Body
            ref={bodyRef}
            data-neighbor-roster=''
            aria-describedby={undefined}
            className='bg-bg-0 pointer-events-auto absolute inset-x-0 z-10 h-full max-h-none max-w-none rounded-t-[20px] shadow-[0_-4px_16px_rgb(0_0_0/10%)]'
            onTransitionRun={trackTransition}
            onTransitionEnd={reportHeight}
            onPointerDownOutside={() => setMenuId(null)}
          >
            <BottomSheet.Title className='sr-only'>주변 멍이웃</BottomSheet.Title>
            <BottomSheet.Handle
              className={cn(
                'm-0! w-full! touch-none! bg-transparent! opacity-100! motion-safe:transition-[height,margin] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]',
                isExpanded ? 'mb-4! h-8!' : 'h-7!'
              )}
              onClick={() => {
                if (!isMoving && snapPoints.length > 1) {
                  onExpandedChange(!isExpanded);
                }
              }}
            >
              <span
                className={cn(
                  'bg-primitive-neutral-300 absolute left-1/2 h-1 w-10 -translate-x-1/2 rounded-full motion-safe:transition-[top] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]',
                  isExpanded ? 'top-3' : 'top-2'
                )}
              />
            </BottomSheet.Handle>
            <button
              type='button'
              aria-label={isExpanded ? '주변 멍이웃 접기' : '주변 멍이웃 펼치기'}
              aria-expanded={isExpanded}
              disabled={snapPoints.length < 2}
              className='sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4'
              onClick={() => onExpandedChange(!isExpanded)}
            >
              {isExpanded ? '접기' : '펼치기'}
            </button>
            <div className='flex h-[60px] items-center justify-between gap-2 pr-5 pl-6'>
              <h2 className='h3-extrabold whitespace-nowrap'>
                멍이웃 <span>{isLoading ? '-' : (data?.neighborCount ?? '-')}</span>
                마리
              </h2>
              <SegmentedControl
                aria-label='멍이웃 반경'
                className='w-auto gap-0.5 p-0.5'
                value={String(radius)}
                onValueChange={(value) => {
                  const nextRadius = RADII.find((item) => String(item) === value);
                  if (nextRadius) onRadiusChange(nextRadius);
                }}
              >
                {RADII.map((option) => (
                  <SegmentedControlItem
                    key={option}
                    value={String(option)}
                    className='min-h-7 min-w-0 px-1.5 tracking-[-0.14px]!'
                  >
                    {option}km
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
            {data && (
              <div
                ref={setList}
                inert={!isExpanded}
                style={{
                  visibility: isExpanded || isMoving ? 'visible' : 'hidden',
                }}
                className='mt-4 grid max-h-[min(360px,45dvh,max(0px,calc(70cqh-162px)))] gap-4 overflow-y-auto px-4'
              >
                <NeighborProfile
                  pin={data.myPin}
                  neighborhood={data.neighborhoodName}
                  radius={radius}
                  onHide={onHide}
                />
                {!isLoading && data.neighbors.length > 0 && (
                  <div>
                    {data.neighbors.map((pin) => (
                      <div key={pin.neighborId} className='relative flex items-center gap-3 py-3'>
                        <NeighborPhoto src={pin.pet.profileImage} />
                        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
                          <p className='body1-bold flex items-center gap-1 break-words'>
                            {pin.pet.name}
                            {pin.virtual && (
                              <span className='bg-fill-secondary-100 text-text-tertiary caption1-regular radius-r1 shrink-0 px-1 leading-[18px]!'>
                                똑독 친구
                              </span>
                            )}
                          </p>
                          <p className='caption1-regular text-text-tertiary leading-[18px]!'>
                            {pin.pet.ageYears === null ? '정보 없음' : `${pin.pet.ageYears}살`}
                          </p>
                        </div>
                        <button
                          type='button'
                          aria-label={`${pin.pet.name} 더보기`}
                          aria-expanded={menuId === pin.neighborId}
                          className='relative grid size-6 shrink-0 place-items-center before:absolute before:-inset-2 before:content-[""]'
                          onClick={() => setMenuId(menuId === pin.neighborId ? null : pin.neighborId)}
                        >
                          <Image src='/images/dog-neighbors-more.svg' alt='' width={24} height={24} unoptimized />
                        </button>
                        {isExpanded && menuId === pin.neighborId && (
                          <>
                            <button
                              type='button'
                              aria-label='더보기 닫기'
                              className='fixed inset-0 z-10 cursor-default'
                              onClick={() => setMenuId(null)}
                            />
                            <div className='bg-bg-0 border-line-200 radius-r2 body2-semibold absolute top-1/2 right-0 z-20 grid w-[120px] gap-4 border p-3'>
                              {!pin.virtual && (
                                <button
                                  type='button'
                                  className='text-left'
                                  onClick={() => {
                                    setMenuId(null);
                                    onReport(pin);
                                  }}
                                >
                                  신고하기
                                </button>
                              )}
                              <button
                                type='button'
                                className='text-error text-left'
                                onClick={() => {
                                  setMenuId(null);
                                  onBlock(pin);
                                }}
                              >
                                차단하기
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <p
                  className='text-text-tertiary py-4 text-center text-xs leading-[17px] tracking-[-0.12px]'
                  style={{ fontFamily: '"Noto Sans KR", var(--font-suit)' }}
                >
                  {NEIGHBOR_PRIVACY}
                </p>
              </div>
            )}
          </BottomSheet.Body>
        </BottomSheet.Root>
      )}
    </div>
  );
};

export { NEIGHBOR_PRIVACY, NeighborProfile, NeighborRoster };
