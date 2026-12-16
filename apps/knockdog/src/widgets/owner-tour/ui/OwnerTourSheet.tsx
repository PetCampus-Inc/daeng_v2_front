'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { cn } from '@knockdog/ui/lib';

import { BottomSheet } from '@shared/ui/bottom-sheet';

interface OwnerTourSheetProps {
  isOpen: boolean;
  close: () => void;
  /** 화면에는 보이지 않는 시트 이름 */
  label: string;
  className?: string;
  /** 스크롤과 상관없이 아래에 고정되는 버튼들 */
  footer: ReactNode;
  children: ReactNode;
}

/** 둘러보기 시트 공통 틀: 위(손잡이·닫기)와 아래(버튼)는 고정하고 가운데만 스크롤한다. 화면·탭이 바뀌면 닫는다. */
function OwnerTourSheet({ isOpen, close, label, className, footer, children }: OwnerTourSheetProps) {
  const pathname = usePathname();
  const openedPathnameRef = useRef(pathname);
  const [isBlurred, setIsBlurred] = useState(false);

  // 시트는 전역에 렌더링되므로, 열려 있는 동안 화면이 바뀌면 명시적으로 닫는다.
  useEffect(() => {
    if (!isOpen) {
      openedPathnameRef.current = pathname;
      return;
    }
    if (openedPathnameRef.current !== pathname) close();
  }, [close, isOpen, pathname]);

  // 탭 전환으로 지운 시트는 다음에 열 때 다시 그린다.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) setIsBlurred(false);
  }

  // 탭 전환 직전에는 닫힘 애니메이션 없이 제거한다.
  // 닫혀 있는 시트는 듣지 않는다. `close`가 '체험 끝내기'인 시트가 있어, 탭만 바꿔도 체험이 끝난다.
  useEffect(() => {
    if (!isOpen) return;

    const handleNativeTabBlur = () => {
      setIsBlurred(true);
      close();
    };

    window.addEventListener('knockdog:native-tab-will-blur', handleNativeTabBlur);
    window.addEventListener('knockdog:native-tab-blur', handleNativeTabBlur);

    return () => {
      window.removeEventListener('knockdog:native-tab-will-blur', handleNativeTabBlur);
      window.removeEventListener('knockdog:native-tab-blur', handleNativeTabBlur);
    };
  }, [close, isOpen]);

  if (isBlurred) return null;

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={(open) => !open && close()}>
      <BottomSheet.Overlay className='z-[100] bg-[#0f141ab3]' />
      <BottomSheet.Body
        aria-describedby={undefined}
        className={cn('z-[101] flex flex-col rounded-t-[24px] p-0', className)}
      >
        <BottomSheet.Title className='sr-only'>{label}</BottomSheet.Title>
        <div className='relative flex h-[60px] shrink-0 justify-center pt-3'>
          <span className='bg-fill-secondary-200 h-1 w-9 rounded-full' />
          <button
            type='button'
            aria-label='닫기'
            className='absolute top-[33px] right-6 flex size-6 items-center justify-center'
            onClick={close}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src='/images/owner-tour/close.svg' alt='' className='size-3.5' />
          </button>
        </div>
        {/* 시트 자체는 끌 때 쓰는 여분 영역이 아래에 있어, 내용만 따로 스크롤한다. */}
        <div className='flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto'>{children}</div>
        <div className='flex shrink-0 flex-col gap-1 px-4 pt-4 pb-[max(var(--safe-area-inset-bottom,0px),16px)]'>
          {footer}
        </div>
      </BottomSheet.Body>
    </BottomSheet.Root>
  );
}

export { OwnerTourSheet };
