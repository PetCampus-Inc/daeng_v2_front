'use client';

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { ActionButton } from '@knockdog/ui';

import { ownerTourContent } from '../config/ownerTourContent';
import { startTour } from '../model/tourSession';
import { OwnerTourChipView } from './OwnerTourChipView';
import { OwnerTourFeatureCards } from './OwnerTourFeatureCards';
import { OwnerTourSheet } from './OwnerTourSheet';

import { useMypageRoleViewStore } from '@features/role-conversion';

import { route } from '@shared/constants/route';
import { useHideNativeTabBar, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import { closeOverlayThenNavigate } from '@shared/lib/navigation/closeOverlayThenNavigate';

interface OwnerTourGuideSheetProps {
  isOpen: boolean;
  close: () => void;
  userId: string;
}

/** 배너를 누르면 뜨는 2단계 안내 시트 */
function OwnerTourGuideSheet({ isOpen, close, userId }: OwnerTourGuideSheetProps) {
  const queryClient = useQueryClient();
  const { push } = useStackNavigation();
  const { navigateToTab } = useTabNavigation();
  const [step, setStep] = useState<1 | 2>(1);
  const { guide } = ownerTourContent;
  const isFirstStep = step === 1;

  // 앱의 하단 탭바는 웹 바깥에 그려져 시트가 가리지 못한다. 브라우저의 탭바는 시트 아래에 깔린다.
  useHideNativeTabBar(isOpen);

  const handleSkip = () => {
    closeOverlayThenNavigate(close, () => {
      void push({ pathname: route.roleConversion.kindergartenSearch.root });
    });
  };

  const handleStart = () => {
    closeOverlayThenNavigate(close, () => {
      startTour(userId);
      useMypageRoleViewStore.getState().setPrefersGuardianView(false);
      // 보호자로 받아 둔 응답(원장 아님)이 남아 있으면 원장 화면에서 쫓겨난다.
      queryClient.removeQueries();
      void navigateToTab('/owner', undefined, 'owner');
    });
  };

  return (
    <OwnerTourSheet
      isOpen={isOpen}
      close={close}
      label={isFirstStep ? guide.firstTitle : guide.secondTitle}
      className='h-[708px]'
      footer={
        <>
          <ActionButton
            type='button'
            variant='primaryFill'
            size='large'
            className='w-full font-bold'
            onClick={isFirstStep ? () => setStep(2) : handleStart}
          >
            {isFirstStep ? guide.next : guide.start}
          </ActionButton>
          <button type='button' className='body2-regular text-text-tertiary h-12 w-full' onClick={handleSkip}>
            {guide.skip}
          </button>
        </>
      }
    >
      <div className='h-[366px] shrink-0'>
        {isFirstStep ? (
          <OwnerTourFeatureCards />
        ) : (
          <div className='relative flex h-full flex-col justify-end gap-11 px-5 py-[42px]'>
            <div className='relative h-[130px] w-full shrink-0 overflow-hidden rounded-[20px] border border-[#ececf1] shadow-[0_10px_28px_-10px_#14171f38]'>
              <img src='/images/owner-tour/guide-header.png' alt='' className='w-full' />
            </div>
            {/* 설명용 그림이라 누르거나 키보드로 고를 수 없게 한다. */}
            <div className='flex justify-center' inert>
              <OwnerTourChipView isExpanded />
            </div>
            <img
              src='/images/owner-tour/guide-arrow.svg'
              alt=''
              className='pointer-events-none absolute top-[185px] left-[calc(50%-24.5px)] w-[49px] -rotate-90'
            />
          </div>
        )}
      </div>
      <div className='flex shrink-0 flex-col items-center gap-1 px-4 pt-[34px] pb-[18px] text-center'>
        <h2 className='h3-extrabold text-text-primary break-keep'>
          {isFirstStep ? guide.firstTitle : guide.secondTitle}
        </h2>
        <p className='body2-regular text-text-secondary whitespace-pre-line'>
          {isFirstStep ? guide.firstDescription : guide.secondDescription}
        </p>
      </div>
    </OwnerTourSheet>
  );
}

export { OwnerTourGuideSheet };
