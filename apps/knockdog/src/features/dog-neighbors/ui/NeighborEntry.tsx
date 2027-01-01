'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionButton, Icon } from '@knockdog/ui';

import { getNeighborEntry, neighborKeys, postNeighborExposure } from '../api/neighbors';
import { NeighborPhoto, NeighborSheet } from './NeighborSheet';

import { useUserStore } from '@entities/user';
import { ApiError, REQUEST_FAILED_MESSAGE } from '@shared/api';
import { route } from '@shared/constants/route';
import { useHideNativeTabBar, useIsNativeTabFocused, useStackNavigation } from '@shared/lib/bridge';
import { toast } from '@shared/ui/toast';

const TOOLTIP_KEY = 'dog-neighbors:intro';

interface NeighborEntryProps {
  showTooltip?: boolean;
  isNativeTabBarHidden?: boolean;
}

const NeighborEntry = ({ showTooltip = true, isNativeTabBarHidden = false }: NeighborEntryProps) => {
  const userId = useUserStore((state) => state.user?.userId);
  const { push } = useStackNavigation();
  const client = useQueryClient();
  const isTabFocused = useIsNativeTabFocused();
  const [hasTooltip, setHasTooltip] = useState(false);
  const tooltipTimer = useRef<number | undefined>(undefined);
  const exposureLock = useRef(false);
  const [sheet, setSheet] = useState<'register' | 'exposure' | null>(null);
  useHideNativeTabBar(sheet !== null && !isNativeTabBarHidden, { rehideOnTabFocus: true });

  const { data, refetch, isFetching } = useQuery({
    queryKey: neighborKeys.entry(userId),
    queryFn: getNeighborEntry,
    enabled: !!userId,
  });

  // 앱은 탭 WebView를 보이기 전에 미리 마운트하므로, 탭이 실제로 포커스된 뒤에만 횟수를 올리고 4초를 센다.
  useEffect(() => {
    if (!showTooltip || !isTabFocused) return;
    const count = Number(localStorage.getItem(TOOLTIP_KEY) ?? 0);
    if (count >= 3) return;
    const frame = window.requestAnimationFrame(() => {
      localStorage.setItem(TOOLTIP_KEY, String(count + 1));
      setHasTooltip(true);
      tooltipTimer.current = window.setTimeout(() => setHasTooltip(false), 4000);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(tooltipTimer.current);
      setHasTooltip(false);
    };
  }, [showTooltip, isTabFocused]);

  const exposure = useMutation({
    mutationFn: postNeighborExposure,
    onSettled: () => {
      exposureLock.current = false;
    },
    onSuccess: () => {
      client.setQueryData(neighborKeys.entry(userId), (entry: typeof data) => entry && { ...entry, exposed: true });
      setSheet(null);
      push({ pathname: '/dog-neighbors', query: { from: 'nearby' } });
    },
    onError: (error) =>
      toast({
        title:
          error instanceof ApiError && error.code === 'NEIGHBOR-400-1'
            ? '집 주소를 먼저 등록해 주세요.'
            : REQUEST_FAILED_MESSAGE,
      }),
  });

  const handleEntryClick = async () => {
    window.clearTimeout(tooltipTimer.current);
    localStorage.setItem(TOOLTIP_KEY, '3');
    setHasTooltip(false);
    if (!userId) {
      push({ pathname: '/auth/login' });
      return;
    }
    const { data: entry, isError } = await refetch();
    if (isError || !entry) {
      toast({ title: REQUEST_FAILED_MESSAGE });
      return;
    }
    if (!entry.hasPet) setSheet('register');
    else if (entry.exposed) push({ pathname: '/dog-neighbors', query: { from: 'nearby' } });
    else setSheet('exposure');
  };

  const pet = data?.representativePet;

  return (
    <>
      <div className='pointer-events-auto absolute bottom-4 left-4'>
        {hasTooltip && (
          <button
            type='button'
            onClick={() => handleEntryClick()}
            className='bg-fill-secondary-700 text-text-primary-inverse caption1-regular radius-r2 absolute bottom-full left-0 mb-2 px-3 py-1.5 leading-[18px]! font-medium! whitespace-nowrap'
          >
            우리 동네 멍이웃을 만나 보세요!
            <Image
              src='/images/dog-neighbors-tooltip-pointer.svg'
              alt=''
              width={13.8425}
              height={9.39922}
              className='pointer-events-none absolute -bottom-[5px] left-4 rotate-180'
              unoptimized
            />
          </button>
        )}
        <button
          type='button'
          aria-label='킁킁 멍이웃'
          disabled={!!userId && isFetching}
          onClick={() => handleEntryClick()}
          className='radius-full bg-primitive-orange-100 border-line-200 relative flex size-12 items-center justify-center border shadow-[0_2px_6px_#0000001f]'
        >
          <Image
            src='/images/dog-neighbors.svg'
            alt=''
            width={24}
            height={24}
            unoptimized
            className='translate-x-px translate-y-0.5'
          />
          {!hasTooltip && data?.hasUnreadKnock && (
            <Image
              src='/images/dog-neighbors-unread-dot.svg'
              alt='읽지 않은 킁킁'
              width={10}
              height={10}
              className='pointer-events-none absolute top-px right-px'
              unoptimized
            />
          )}
        </button>
      </div>
      {sheet === 'register' && (
        <NeighborSheet
          layout='entry'
          title='강아지를 먼저 등록해 주세요'
          headingIcon={
            <span className='bg-bg-100 mb-3.5 grid size-[72px] place-items-center rounded-full'>
              <Icon icon='Paw' className='text-text-accent size-8' />
            </span>
          }
          description={
            '멍이웃은 강아지 프로필이 있어야 이용할 수 있어요.\n등록한 강아지가 우리 동네 대표 강아지로 보여요.'
          }
          onClose={() => setSheet(null)}
        >
          <ActionButton
            className='mt-4 w-full font-bold!'
            size='large'
            variant='primaryFill'
            onClick={() => {
              setSheet(null);
              push({ pathname: '/mypage/pet-add' });
            }}
          >
            강아지 등록하기
          </ActionButton>
          <ActionButton
            className='text-text-tertiary! mt-1 h-10 w-full border-transparent p-0 text-sm! font-semibold!'
            size='large'
            variant='secondaryLine'
            onClick={() => setSheet(null)}
          >
            다음에 할게요
          </ActionButton>
        </NeighborSheet>
      )}
      {sheet === 'exposure' && (
        <NeighborSheet
          layout='entry'
          title={`우리 동네에 ${pet?.name ?? '우리 강아지'}를 보여줄까요?`}
          description='멍이웃을 만나려면 우리 강아지도 함께 보여줘야 해요.'
          isPending={exposure.isPending}
          onClose={() => setSheet(null)}
        >
          {pet && (
            <div className='border-line-100 flex items-start gap-3 border-b py-3'>
              <NeighborPhoto src={pet.profileImage} className='size-[52px]' />
              <div>
                <strong className='h3-extrabold'>{pet.name}</strong>
                <p className='caption1-regular text-text-secondary leading-[18px]!'>
                  대표 강아지{pet.ageYears !== null && ` · ${pet.ageYears}살`}
                </p>
              </div>
            </div>
          )}
          <dl className='body2-regular bg-bg-100 radius-r3 mt-4 grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 gap-y-2.5 p-4'>
            <dt className='text-text-accent font-bold'>보여요</dt>
            <dd className='body2-semibold'>사진 · 이름 · 나이</dd>
            <dt className='text-text-tertiary font-bold'>안 보여요</dt>
            <dd>정확한 위치 · 보호자 정보 · 다니는 유치원</dd>
          </dl>
          <p className='caption1-regular text-text-tertiary mt-2 px-0.5 leading-[18px]!'>
            집 주소를 기준으로 200~500m 떨어진 대략의 위치가 서버에 저장되어 다른 멍이웃에게 표시돼요.
            <br />
            노출을 끄면 저장된 위치는 삭제돼요.
          </p>
          <button
            type='button'
            className='caption1-regular text-text-tertiary mt-1 px-0.5 underline underline-offset-2'
            onClick={() => push({ pathname: route.terms.location.root })}
          >
            위치기반서비스 이용약관 보기
          </button>
          <ActionButton
            className='mt-4 w-full font-bold!'
            size='large'
            variant='primaryFill'
            disabled={exposure.isPending}
            onClick={() => {
              if (exposureLock.current) return;
              exposureLock.current = true;
              exposure.mutate();
            }}
          >
            우리 동네에 보여주기
          </ActionButton>
          <ActionButton
            className='text-text-tertiary! mt-1 h-10 w-full border-transparent p-0 text-sm! font-semibold!'
            size='large'
            variant='secondaryLine'
            disabled={exposure.isPending}
            onClick={() => setSheet(null)}
          >
            다음에 할게요
          </ActionButton>
        </NeighborSheet>
      )}
    </>
  );
};

export { NeighborEntry };
