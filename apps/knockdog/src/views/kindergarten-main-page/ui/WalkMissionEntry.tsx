import { useEffect, useRef, useState } from 'react';
import { ActionButton } from '@knockdog/ui';

import { useHideNativeTabBar, useNativeBackHandler } from '@shared/lib/bridge';
import { BottomSheet } from '@shared/ui/bottom-sheet';

const IMAGE_PATH = '/images/walk-mission';
const MAX_REDRAWS = 3;
const SPIN_DURATION_MS = 1400;
const PREVIEW_MISSIONS = [
  ['산책하면서 하트 모양 찾기', '나뭇잎, 돌, 얼룩 무엇이든 좋아요'],
  ['안 가 본 골목 한 곳 걸어 보기', '처음 가 본 골목 풍경을 담아 보세요'],
  ['벤치에서 쉬면서 투샷 찍기', '강아지와 함께 사진을 찍어 보세요'],
  ['발 사진 찍기', '오늘 걸은 길과 강아지 발을 담아 보세요'],
  ['강아지와 하늘을 한 장에 담기', '산책길의 하늘을 배경으로 찍어 보세요'],
  ['산책길에서 큰 나무 찾기', '나무 아래에서 강아지 사진을 찍어 보세요'],
] as const;

const WHEEL_LABELS = [
  { left: 151.5, top: 57 },
  { left: 186.5, top: 118 },
  { left: 151.5, top: 179 },
  { left: 80.5, top: 179 },
  { left: 45.5, top: 118 },
  { left: 80.5, top: 57 },
];

interface WalkMissionEntryProps {
  isVisible: boolean;
}

const WalkMissionEntry = ({ isVisible }: WalkMissionEntryProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [redrawsLeft, setRedrawsLeft] = useState(MAX_REDRAWS);
  const [result, setResult] = useState<(typeof PREVIEW_MISSIONS)[number]>();
  const [rotation, setRotation] = useState(0);
  const timerRef = useRef<number | undefined>(undefined);
  const wheelRef = useRef<HTMLDivElement>(null);

  useHideNativeTabBar(isOpen, { rehideOnTabFocus: true });
  useNativeBackHandler(() => {}, isOpen && isSpinning);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  useEffect(() => {
    if (!isSpinning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = wheelRef.current?.animate(
      [{ transform: 'rotate(0deg)' }, { transform: `rotate(${rotation}deg)` }],
      { duration: SPIN_DURATION_MS, easing: 'cubic-bezier(0.15, 0.65, 0.2, 1)', fill: 'forwards' }
    );
    return () => animation?.cancel();
  }, [isSpinning, rotation]);

  const handleSpin = () => {
    if (timerRef.current !== undefined || (result && redrawsLeft === 0)) return;

    const index = Math.floor(Math.random() * PREVIEW_MISSIONS.length);
    const target = (360 - (index * 60 + 30)) % 360;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SPIN_DURATION_MS;

    if (result) setRedrawsLeft((count) => count - 1);
    setResult(undefined);
    setIsSpinning(true);
    setRotation(1080 + target);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setResult(PREVIEW_MISSIONS[index]);
      setIsSpinning(false);
    }, duration);
  };

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={setIsOpen} dismissible={!isSpinning}>
      <BottomSheet.Trigger asChild>
        <button
          type='button'
          hidden={!isVisible}
          className='bg-bg-0 text-text-primary body2-semibold mt-[10px] flex cursor-pointer items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-2 shadow-[0_2px_10px_#0000001f] hidden:hidden'
        >
          <span className='bg-primitive-orange-50 grid size-[26px] shrink-0 place-items-center rounded-full'>
            <img src={`${IMAGE_PATH}-dice.svg`} alt='' width={16} height={16} className='rotate-11' />
          </span>
          오늘 뭐 하고 놀까?
        </button>
      </BottomSheet.Trigger>
      <BottomSheet.Portal>
        <BottomSheet.Overlay className='z-[100]' />
        <BottomSheet.Body
          className='bg-bg-0 z-[101] overflow-y-auto rounded-t-3xl pb-[max(12px,var(--bottom-nav-inset,0px))]'
          aria-describedby='walk-mission-description'
        >
          <div className='flex h-8 shrink-0 justify-center pt-3'>
            <BottomSheet.Handle className='bg-fill-secondary-400 m-0 h-1 w-9' />
          </div>
          <div className='flex flex-col items-center gap-1 px-4 py-3.5 text-center'>
            <BottomSheet.Title className='h3-extrabold'>오늘 뭐 하고 놀까?</BottomSheet.Title>
            <p id='walk-mission-description' className='body2-regular text-text-secondary'>
              룰렛을 돌려 오늘의 산책 미션을 뽑아요
            </p>
          </div>
          {result ? (
            <div className='border-line-200 mx-4 my-4 flex min-h-[198px] flex-col items-center justify-center gap-2 rounded-2xl border px-4 text-center' role='status'>
              <span className='bg-primitive-orange-50 grid size-14 place-items-center rounded-full'>
                <img src={`${IMAGE_PATH}-dice.svg`} alt='' width={16} height={16} className='rotate-11' />
              </span>
              <p className='h3-extrabold'>{result[0]}</p>
              <p className='body2-regular text-text-secondary'>{result[1]}</p>
            </div>
          ) : (
            <div className='relative mx-auto h-[245px] w-[232px] shrink-0' aria-hidden='true'>
              <div
                ref={wheelRef}
                className='absolute inset-0 origin-[116px_126px]'
              >
                <img src={`${IMAGE_PATH}-wheel.svg`} alt='' width={232} height={242} className='absolute top-[3px]' />
                {WHEEL_LABELS.map(({ left, top }) => (
                  <span key={`${left}-${top}`} className='body2-semibold absolute -translate-x-1/2' style={{ left, top }}>
                    ???
                  </span>
                ))}
              </div>
              <img src={`${IMAGE_PATH}-hub.svg`} alt='' width={76} height={76} className='absolute top-[90px] left-[78px]' />
              <span className='absolute top-[110px] left-[100px] grid size-8 place-items-center'>
                <img src={`${IMAGE_PATH}-hub-dice.svg`} alt='' width={16} height={16} className='scale-175' />
              </span>
              <img src={`${IMAGE_PATH}-pointer.svg`} alt='' width={28} height={30} className='absolute top-0 left-[102px]' />
            </div>
          )}
          <div className='flex flex-col gap-1 px-4 pt-2'>
            <ActionButton type='button' variant='primaryFill' size='large' onClick={handleSpin} disabled={isSpinning || redrawsLeft === 0}>
              {result ? '다시 뽑기' : '룰렛 돌리기'}
            </ActionButton>
            <p className='body2-semibold text-text-tertiary py-3.5 text-center' role='status'>
              {redrawsLeft > 0 ? `${redrawsLeft}번 다시 뽑을 수 있어요` : '다시 뽑기 횟수를 모두 사용했어요'}
            </p>
          </div>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
};

export { WalkMissionEntry };
