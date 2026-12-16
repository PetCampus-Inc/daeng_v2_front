'use client';

import { useState } from 'react';
import { overlay } from 'overlay-kit';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { OwnerKindergartenNewsImageViewer } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsImageViewer';
import { Skeleton } from '@shared/ui/skeleton';

interface OwnerKindergartenNewsDetailImageListProps {
  imageUrls: string[];
}

interface DetailImageItemProps {
  src: string;
  index: number;
  total: number;
  onOpen: (index: number) => void;
}

/** 상세의 정사각형 썸네일. 원본은 이미지 뷰어에서 확인한다. */
function DetailImageItem({ src, index, total, onOpen }: DetailImageItemProps) {
  const { detail } = ownerKindergartenNewsContent;
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <button
      type='button'
      data-demo-allowed
      aria-label={detail.imageAriaLabel.replace('{index}', String(index + 1)).replace('{total}', String(total))}
      className='radius-r3 relative block aspect-square w-full overflow-hidden'
      onClick={() => onOpen(index)}
    >
      {!isLoaded ? <Skeleton className='absolute inset-0 size-full' /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element -- 목록의 첨부 사진 썸네일 */}
      <img
        src={src}
        alt=''
        className={`absolute inset-0 size-full object-cover ${isLoaded ? '' : 'opacity-0'}`}
        draggable={false}
        onLoad={() => setIsLoaded(true)}
      />
    </button>
  );
}

function OwnerKindergartenNewsDetailImageList({ imageUrls }: OwnerKindergartenNewsDetailImageListProps) {
  if (imageUrls.length === 0) return null;

  const handleOpen = (index: number) => {
    overlay.open(({ isOpen, close }) => (
      <OwnerKindergartenNewsImageViewer
        isOpen={isOpen}
        close={close}
        imageUrls={imageUrls}
        initialIndex={index}
      />
    ));
  };

  return (
    <div className='mt-5 grid w-full grid-cols-3 gap-1.5'>
      {imageUrls.map((src, index) => (
        <DetailImageItem
          key={`${src}-${index}`}
          src={src}
          index={index}
          total={imageUrls.length}
          onOpen={handleOpen}
        />
      ))}
    </div>
  );
}

export { OwnerKindergartenNewsDetailImageList };
