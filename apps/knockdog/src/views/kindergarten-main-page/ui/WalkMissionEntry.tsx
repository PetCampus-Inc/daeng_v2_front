import { useEffect, useRef, useState } from 'react';
import { ActionButton } from '@knockdog/ui';

import { useDailyWalkMission } from '@entities/walk-mission';
import { ApiError } from '@shared/api';
import { useHideNativeTabBar, useNativeBackHandler, useStackNavigation } from '@shared/lib/bridge';
import { BottomSheet } from '@shared/ui/bottom-sheet';
import { toast } from '@shared/ui/toast';

const IMAGE_PATH = '/images/walk-mission';
const SPIN_DURATION_MS = 1400;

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
  const mission = useDailyWalkMission(isVisible);
  const { push } = useStackNavigation();
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [spinDay, setSpinDay] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const operationRef = useRef(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const today = mission.data;
  const isOpen = openDay === mission.date && today?.status !== 'COMPLETED' && today?.status !== 'IN_PROGRESS';
  const isSpinning = spinDay === mission.date;
  const result = isSpinning ? null : today?.mission;
  const redrawsLeft = today?.remainingRedraws ?? 0;

  useHideNativeTabBar(isOpen, { rehideOnTabFocus: true });
  useNativeBackHandler(() => {}, isOpen && (isSpinning || isConfirming));
  useEffect(() => {
    if (!isSpinning || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = wheelRef.current?.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(1110deg)' }],
      { duration: SPIN_DURATION_MS, easing: 'cubic-bezier(0.15, 0.65, 0.2, 1)', fill: 'forwards' }
    );
    return () => animation?.cancel();
  }, [isSpinning]);

  const handleSpin = async () => {
    if (operationRef.current || !today || (result && redrawsLeft === 0 && !mission.hasPendingDraw)) return;
    operationRef.current = true;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SPIN_DURATION_MS;
    setSpinDay(mission.date);
    try {
      await Promise.all([mission.draw(), new Promise<void>((resolve) => window.setTimeout(resolve, duration))]);
    } catch (error) {
      toast({
        title: error instanceof ApiError && String(error.code) === 'WALK_MISSION-429-1'
          ? '오늘은 더 이상 다시 뽑을 수 없어요'
          : '미션을 뽑지 못했어요. 잠시 후 다시 시도해 주세요.',
      });
    } finally {
      operationRef.current = false;
      setSpinDay(null);
    }
  };

  const handleConfirm = async () => {
    if (operationRef.current || mission.hasPendingDraw) return;
    operationRef.current = true;
    setIsConfirming(true);
    try {
      await mission.confirm();
      setOpenDay(null);
    } catch {
      toast({ title: '미션을 확정하지 못했어요. 잠시 후 다시 시도해 주세요.' });
    } finally {
      operationRef.current = false;
      setIsConfirming(false);
    }
  };

  const handleOpenCertification = () => {
    void push({ pathname: '/kindergarten/walk-mission' }).catch(() => {
      toast({ title: '미션 인증 화면을 열지 못했어요.' });
    });
  };

  if (today?.status === 'IN_PROGRESS' && today.mission) {
    return (
      <button
        type='button'
        hidden={!isVisible}
        className='bg-bg-0 text-text-primary mt-2 flex w-full cursor-pointer items-center gap-2.5 rounded-full py-2.5 pr-4 pl-3 text-left shadow-[0_2px_10px_#0000001f] hidden:hidden'
        onClick={handleOpenCertification}
      >
        <span className='bg-primitive-orange-50 grid size-[26px] shrink-0 place-items-center rounded-full'>
          <img src={`${IMAGE_PATH}-dice.svg`} alt='' width={16} height={16} className='rotate-11' />
        </span>
        <span className='label-semibold min-w-0 flex-1 truncate'>{today.mission.title}</span>
        <span className='bg-fill-primary-500 text-text-primary-inverse caption2-semibold shrink-0 rounded-lg px-3 py-2'>
          인증하기
        </span>
      </button>
    );
  }

  const handleOpenChange = (open: boolean) => {
    if (open && today?.status === 'COMPLETED') {
      handleOpenCertification();
      return;
    }
    if (!open && !operationRef.current) setOpenDay(null);
    else if (open && today) setOpenDay(mission.date);
    else if (open && mission.isError) {
      void mission.refresh();
      toast({ title: '오늘의 미션을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' });
    }
  };

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={handleOpenChange} dismissible={!isSpinning && !isConfirming}>
      <BottomSheet.Trigger asChild>
        <button
          type='button'
          hidden={!isVisible}
          disabled={mission.isPending && !mission.isError}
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
          className='bg-bg-0 z-[101] max-h-dvh overflow-clip rounded-t-3xl pb-[max(12px,var(--bottom-nav-inset,0px))]'
          aria-describedby='walk-mission-description'
        >
          <div className='flex h-8 shrink-0 justify-center pt-3 [@media(max-height:500px)]:h-5 [@media(max-height:500px)]:pt-2'>
            <BottomSheet.Handle className='bg-fill-secondary-400 m-0 h-1 w-9' />
          </div>
          <div className='flex flex-col items-center gap-1 px-4 py-3.5 text-center [@media(max-height:500px)]:py-2'>
            <BottomSheet.Title className='h3-extrabold'>오늘 뭐 하고 놀까?</BottomSheet.Title>
            <p id='walk-mission-description' className='body2-regular text-text-secondary'>
              룰렛을 돌려 오늘의 산책 미션을 뽑아요
            </p>
          </div>
          {result ? (
            <div className='border-line-200 mx-6 mt-[18px] mb-[35px] flex min-h-[198px] flex-col items-center justify-center gap-4 rounded-2xl border p-5 text-center [@media(max-height:500px)]:my-2 [@media(max-height:500px)]:min-h-0 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:p-3' role='status'>
              <span className='bg-primitive-orange-50 grid size-16 shrink-0 place-items-center rounded-full'>
                <img src={`${IMAGE_PATH}-hub-dice.svg`} alt='' width={16} height={16} className='scale-[2.052]' />
              </span>
              <div className='flex flex-col gap-1'>
                <p className='h2-extrabold'>{result.title}</p>
                <p className='body2-regular text-text-secondary'>{result.description}</p>
              </div>
            </div>
          ) : (
            <div className='relative mx-auto h-[245px] w-[232px] shrink-0 [@media(max-height:500px)]:[zoom:0.5]' aria-hidden='true'>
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
                <img src={`${IMAGE_PATH}-hub-dice.svg`} alt='' width={16} height={16} className='scale-[2.052]' />
              </span>
              <img src={`${IMAGE_PATH}-pointer.svg`} alt='' width={28} height={30} className='absolute top-0 left-[102px]' />
            </div>
          )}
          <div className='flex flex-col gap-1 px-4 pt-2'>
            {result ? (
              <div className='grid grid-cols-2 gap-[9px] pt-1 pb-1.5'>
                <ActionButton variant='tertiaryFill' size='medium' className='body2-bold' onClick={handleSpin} disabled={isConfirming || (redrawsLeft === 0 && !mission.hasPendingDraw)}>
                  다시 뽑기
                </ActionButton>
                <ActionButton variant='primaryFill' size='medium' className='body2-bold' onClick={handleConfirm} disabled={isConfirming || mission.hasPendingDraw}>
                  이 미션으로 할게요
                </ActionButton>
              </div>
            ) : (
              <ActionButton type='button' variant='primaryFill' size='large' className='body1-bold' onClick={handleSpin} disabled={isSpinning}>
                룰렛 돌리기
              </ActionButton>
            )}
            <p className='body2-semibold text-text-tertiary py-3.5 text-center [@media(max-height:500px)]:py-1.5' role='status'>
              {redrawsLeft > 0 ? `${redrawsLeft}번 다시 뽑을 수 있어요` : '오늘은 더 이상 다시 뽑을 수 없어요'}
            </p>
          </div>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
};

export { WalkMissionEntry };
