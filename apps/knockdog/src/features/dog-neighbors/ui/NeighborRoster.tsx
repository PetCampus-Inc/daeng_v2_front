import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { SegmentedControl, SegmentedControlItem, Switch } from '@knockdog/ui';

import type { NeighborMap, NeighborPin, Radius } from '../api/neighbors';
import { NeighborPhoto } from './NeighborSheet';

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
  const pointerStart = useRef<number | null>(null);
  const hasDragged = useRef(false);
  const rosterRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const roster = rosterRef.current;
    if (!roster) return;
    const observer = new ResizeObserver(() => onHeightChange(roster.offsetHeight));
    observer.observe(roster);
    return () => observer.disconnect();
  }, [onHeightChange]);

  return (
    <section
      ref={rosterRef}
      aria-label='주변 멍이웃'
      className='bg-bg-0 absolute inset-x-0 bottom-0 z-10 max-h-[70%] rounded-t-[20px] pb-[38px] shadow-[0_-4px_16px_rgb(0_0_0/10%)]'
    >
      <button
        type='button'
        aria-label={isExpanded ? '주변 멍이웃 접기' : '주변 멍이웃 펼치기'}
        aria-expanded={isExpanded}
        className='flex h-7 w-full touch-none justify-center pt-2 aria-expanded:mb-4 aria-expanded:h-8 aria-expanded:pt-3'
        onPointerDown={(event) => {
          pointerStart.current = event.clientY;
          hasDragged.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          if (pointerStart.current === null) return;
          const distance = event.clientY - pointerStart.current;
          pointerStart.current = null;
          if (Math.abs(distance) < 20) return;
          hasDragged.current = true;
          onExpandedChange(distance < 0);
        }}
        onClick={() => {
          if (!hasDragged.current) onExpandedChange(!isExpanded);
          hasDragged.current = false;
        }}
      >
        <span className='bg-primitive-neutral-300 h-1 w-10 rounded-full' />
      </button>
      <div className='flex h-[60px] items-center justify-between gap-2 pr-5 pl-6'>
        <h2 className='h3-extrabold whitespace-nowrap'>
          멍이웃 <span>{isLoading ? '-' : (data?.neighborCount ?? '-')}</span>마리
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
      {isExpanded && data && (
        <div className='mt-4 grid max-h-[min(360px,45dvh)] gap-4 overflow-y-auto px-4'>
          <NeighborProfile pin={data.myPin} neighborhood={data.neighborhoodName} radius={radius} onHide={onHide} />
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
                    {pin.pet.ageYears !== null && (
                      <p className='caption1-regular text-text-tertiary leading-[18px]!'>{pin.pet.ageYears}살</p>
                    )}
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
                  {menuId === pin.neighborId && (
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
    </section>
  );
};

export { NEIGHBOR_PRIVACY, NeighborProfile, NeighborRoster };
