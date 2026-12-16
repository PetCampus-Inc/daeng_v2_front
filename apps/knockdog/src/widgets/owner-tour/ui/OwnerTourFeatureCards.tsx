'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';

import { cn } from '@knockdog/ui/lib';
import useEmblaCarousel from 'embla-carousel-react';

import { ownerTourContent } from '../config/ownerTourContent';

/** 기능 소개 카드 3장과 위치 표시 (안내 시트·종료 시트 공통) */
function OwnerTourFeatureCards({ edgeClassName = 'first:ml-5 last:mr-5' }: { edgeClassName?: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const { cards } = ownerTourContent;

  // 손가락과 마우스 끌기를 모두 받는다.
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'center', containScroll: 'trimSnaps' });

  useEffect(() => {
    if (!emblaApi) return;

    const handleSelect = () => {
      const index = emblaApi.selectedScrollSnap();
      const isEnd = index === emblaApi.scrollSnapList().length - 1;
      setActiveIndex(isEnd ? cards.length - 1 : index);
    };

    emblaApi.on('select', handleSelect).on('reInit', handleSelect);

    return () => {
      emblaApi.off('select', handleSelect).off('reInit', handleSelect);
    };
  }, [cards.length, emblaApi]);

  return (
    <div className='w-full shrink-0'>
      <div ref={emblaRef} data-vaul-no-drag className='cursor-grab overflow-hidden active:cursor-grabbing'>
        <div className='flex touch-pan-y gap-3 pt-4 pb-[31px]'>
          {cards.map((card) => (
            <div
              key={card.title}
              className={cn(
                'w-[206px] shrink-0 overflow-hidden rounded-[20px] border border-[#ececf1] bg-white shadow-[0_10px_28px_-10px_#14171f38] select-none',
                edgeClassName
              )}
            >
              <div className='relative h-[247px] overflow-hidden'>
                <img src={card.image} alt='' draggable={false} className={cn('absolute max-w-none', card.className)} />
              </div>
              <p className='body1-bold text-text-primary flex h-14 items-center justify-center pb-1 font-extrabold!'>
                {card.title}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className='flex justify-center gap-1.5 py-1' aria-hidden='true'>
        {cards.map((card, index) => (
          <span
            key={card.title}
            className={cn('h-1.5 rounded-full', index === activeIndex ? 'w-[18px] bg-[#15161b]' : 'w-1.5 bg-[#dedee3]')}
          />
        ))}
      </div>
    </div>
  );
}

export { OwnerTourFeatureCards };
