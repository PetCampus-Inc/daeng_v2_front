import { motion } from 'framer-motion';
import { Paw, Verified } from '@knockdog/icons';
import { cn } from '@knockdog/ui/lib';

import { formatMapPinName } from '../lib/formatMapPinName';
import { getPinLabelStyle, PIN_LAYOUTS, type PinAppearance } from '../lib/pinVisibility';
import type { KindergartenListItem } from '@entities/kindergarten';

const MAP_PIN_ASSETS = '/images/kindergarten-map';
const ZOOMED_OUT_PIN = 'bg-fill-primary-500 border-fill-secondary-0 block rounded-full border-2 shadow-[0_2px_6px_rgba(0,0,0,0.16)]';
const PIN_SHADOW = 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.16)]';

interface KindergartenPinProps {
  item: KindergartenListItem;
  appearance: PinAppearance;
  fontFamily?: string;
}

/** 유치원 하나의 지도 핀(축소 점 또는 아이콘과 이름)을 그린다. */
function KindergartenPin({ item, appearance, fontFamily }: KindergartenPinProps) {
  if (appearance === 'dot' || appearance === 'numbered') {
    return (
      <span
        data-testid='kindergarten-dot-pin'
        aria-label={item.title}
        className={ZOOMED_OUT_PIN}
        style={{ width: PIN_LAYOUTS.dot.width, height: PIN_LAYOUTS.dot.height }}
      />
    );
  }

  return (
    <div data-testid='kindergarten-labeled-pin' className='relative flex flex-col items-center select-none'>
      <PinShape appearance={appearance} />
      <span
        style={{ ...getPinLabelStyle(appearance), fontFamily }}
        className='text-text-primary pointer-events-none absolute top-full text-center whitespace-pre'
      >
        {formatMapPinName(item.title)}
      </span>
    </div>
  );
}

/** 핀 상태에 맞는 아이콘 모양(선택·연결·인증·저장·기본)을 그린다. */
function PinShape({ appearance }: { appearance: PinAppearance }) {
  const { width, height } = PIN_LAYOUTS[appearance];
  const size = { width, height };

  if (appearance === 'selected') {
    return (
      <span style={size} className={cn('relative block', PIN_SHADOW)}>
        <PinAsset name='selected-shape' className='absolute top-[1.9px] left-[1.6px]' />
        <span aria-hidden='true' className='absolute top-[10.86px] left-[11px] size-[10px] rounded-full bg-white' />
      </span>
    );
  }

  if (appearance === 'connected') {
    return (
      <span style={size} className={cn('bg-fill-secondary-800 border-fill-secondary-0 grid place-items-center rounded-full border-2', PIN_SHADOW)}>
        <Paw
          aria-hidden='true'
          className='text-fill-secondary-0'
          width={11.6665}
          height={10.111}
          viewBox='2 3 20 17.333'
        />
      </span>
    );
  }

  if (appearance === 'verified') {
    return (
      <span style={size} className={cn('bg-fill-primary-500 border-fill-secondary-0 relative grid place-items-center rounded-full border-2', PIN_SHADOW)}>
        <Verified aria-hidden='true' inverted width={12.6943} height={12.6943} viewBox='2.066 2.066 15.868 15.868' />
      </span>
    );
  }

  return (
    <span style={size} className='relative block'>
      <PinAsset name={appearance === 'saved' ? 'saved' : 'default'} className='absolute -top-1 -left-[6px]' />
    </span>
  );
}

/** 내 주변 지도의 현재 위치 핀을 그린다. */
function ExploreCurrentLocationPin() {
  return (
    <span aria-label='현재 위치' className='relative block size-4'>
      <PinAsset name='current-location' className='absolute -top-[17.6px] -left-[17.6px]' />
      <span className='absolute inset-px grid place-items-center rounded-full bg-white motion-reduce:hidden'>
        <motion.span
          className='size-[8.8203125px] rounded-full bg-[#1890ff]'
          animate={{ scale: [1, 1, 13.14453125 / 8.8203125, 13.14453125 / 8.8203125, 1] }}
          transition={{
            duration: 2,
            times: [0, 0.1, 0.5, 0.6, 1],
            ease: ['linear', 'easeOut', 'linear', 'easeOut'],
            repeat: Infinity,
          }}
        />
      </span>
    </span>
  );
}

/** 지도 핀 그림 파일(SVG)을 그린다. */
function PinAsset({ name, className }: { name: string; className?: string }) {
  return <img alt='' draggable={false} src={`${MAP_PIN_ASSETS}/${name}.svg`} className={cn('max-w-none', className)} />;
}

/** 같은 건물 유치원 수를 보여 주는 숫자 핀(축소 시 점)을 그린다. */
function KindergartenCountPin({
  count,
  appearance,
  fontFamily,
}: {
  count: number;
  appearance: PinAppearance;
  fontFamily?: string;
}) {
  const { width, height } = PIN_LAYOUTS[appearance];
  const isDot = appearance === 'dot';
  return (
    <span
      data-testid='kindergarten-count-pin'
      aria-label={`같은 주소의 유치원 ${count}곳`}
      style={{ width, height, fontFamily }}
      className={
        isDot
          ? ZOOMED_OUT_PIN
          : cn(
              'bg-fill-primary-500 border-fill-secondary-0 text-text-primary-inverse grid place-items-center rounded-full border-2 px-1 text-xs leading-none font-extrabold',
              PIN_SHADOW
            )
      }
    >
      {!isDot && count}
    </span>
  );
}

export { ExploreCurrentLocationPin, KindergartenCountPin, KindergartenPin };
