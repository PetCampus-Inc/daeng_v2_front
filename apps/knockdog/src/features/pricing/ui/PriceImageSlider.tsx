'use client';

import Image from 'next/image';
import { overlay } from 'overlay-kit';

import { KindergartenImageViewer } from '@features/kindergarten-main';

interface PriceImageSliderProps {
  images: string[];
}

/** 가격표 썸네일 한 변 길이(px) */
const THUMBNAIL_SIZE = 120;

function toImageUrl(image: string) {
  if (image.startsWith('http://') || image.startsWith('https://')) return image;
  return `${process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? ''}${image}`;
}

/**
 * 가격표 이미지 섹션. 제목 옆 숫자는 이미지 수이고, 이미지가 없으면 섹션을 보여 주지 않는다.
 * 이미지를 누르면 전체 화면으로 보고, 많아지면 가로로 스크롤한다.
 */
function PriceImageSlider({ images }: PriceImageSliderProps) {
  const imageUrls = images.map(toImageUrl);

  if (imageUrls.length === 0) return null;

  const handleImageClick = (index: number) => {
    overlay.open(({ isOpen, unmount }) => (
      <KindergartenImageViewer
        isOpen={isOpen}
        images={imageUrls}
        initialIndex={index}
        onClose={unmount}
      />
    ));
  };


  return (
    <section className='gap-x3 flex flex-col'>
      <div className='gap-x1 flex'>
        <h3 className='body1-bold text-text-primary'>가격표</h3>
        <span className='text-text-accent body1-bold'>{imageUrls.length}</span>
      </div>
      <div className='scrollbar-hide gap-x3_5 flex overflow-x-auto'>
        {imageUrls.map((image, index) => (
          <button
            key={`${image}-${index}`}
            type='button'
            onClick={() => handleImageClick(index)}
            className='radius-r2 bg-bg-0 size-[120px] shrink-0 overflow-hidden'
          >
            <Image
              src={image}
              alt=''
              className='size-[120px] object-cover'
              width={THUMBNAIL_SIZE}
              height={THUMBNAIL_SIZE}
            />
          </button>
        ))}
      </div>
    </section>
  );
}

export { PriceImageSlider };
