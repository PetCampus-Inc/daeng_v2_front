'use client';

import type { ReactNode } from 'react';
import { cn } from '@knockdog/ui/lib';
import Image from 'next/image';
import { GuardianKindergartenHomeSegment } from './GuardianKindergartenHomeSegment';
import { GuardianDiarySegmentFrame } from './GuardianDiarySegmentFrame';

interface GuardianLogEmptyProps {
  content: { imageSrc: string; imageAlt: string; title: string };
  description: string;
  hasNoPet?: boolean;
  children?: ReactNode;
}

export const GuardianLogEmpty = ({ content, description, hasNoPet = false, children }: GuardianLogEmptyProps) => (
  <GuardianDiarySegmentFrame showDiary={!hasNoPet}>
    <div className='min-h-0 w-full flex-1 overflow-y-auto pb-(--bottom-bar-height)'>
      <GuardianKindergartenHomeSegment opensOnboarding={!hasNoPet} />
      <section
        className={cn(
          'flex flex-col items-center justify-center gap-5 px-4 text-center',
          children ? 'min-h-full pt-6 pb-[104px]' : 'mb-24 min-h-[400px]'
        )}
      >
        <div className='flex h-[200px] items-center'>
          <Image
            src={content.imageSrc}
            alt={content.imageAlt}
            width={200}
            height={200}
            className={children ? 'size-[200px] object-contain' : 'size-[180px] object-contain'}
            priority
            unoptimized={hasNoPet}
          />
        </div>
        <div className='flex flex-col gap-1'>
          <h2 className='h2-extrabold text-text-primary'>{content.title}</h2>
          <p className='body1-regular text-text-primary whitespace-pre-line'>{description}</p>
        </div>
        {children}
      </section>
    </div>
  </GuardianDiarySegmentFrame>
);
