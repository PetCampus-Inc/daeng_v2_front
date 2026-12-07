import { useState } from 'react';
import Image from 'next/image';
import { Icon } from '@knockdog/ui';
import { ServiceBadgesTruncated, BUSINESS_STATUS_LABELS, CTAG_MAP, type KindergartenNear } from '@entities/kindergarten';
import { BookmarkToggleIcon, type BookmarkRemoveConfirmation } from '@entities/bookmark';
import { useStackNavigation } from '@shared/lib/bridge';
import { resolvePublicImageSrc } from '@shared/lib/utils/resolvePublicImageSrc';

interface KindergartenNearProps extends KindergartenNear {
  /** 저장 해제를 하기 전에 거칠 확인 단계 (예: 저장 해제 확인 모달) */
  confirmRemoveBookmark?: (id: string) => Promise<BookmarkRemoveConfirmation>;
}

const KindergartenNearCard = ({
  id,
  title,
  banner,
  ctg,
  dist,
  roadAddress,
  reviewCount,
  businessStatus,
  operationDescription,
  price,
  serviceTags,
  pickupType,
  memoDate,
  bookmarked = false,
  confirmRemoveBookmark,
}: KindergartenNearProps) => {
  const { push } = useStackNavigation();
  const [hasBannerError, setHasBannerError] = useState(false);
  const bannerImageSrc = resolvePublicImageSrc(banner?.[0]);

  const handleClick = () => {
    push({ pathname: `/kindergarten/${id}`, params: { entrySource: 'kindergarten-list' } });
  };

  return (
    <div className='min-w-[233px]' role='button' onClick={handleClick}>
      <div className='relative mb-2 rounded-lg'>
        {bannerImageSrc && (
          hasBannerError ? (
            // next/image 최적화 응답을 디코드하지 못하는 WebView에서 S3 원본으로 폴백한다.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={bannerImageSrc}
              alt='페이지 이미지'
              className='h-[142px] w-[233px] rounded-lg object-cover'
              width={233}
              height={142}
              loading='lazy'
              decoding='async'
              draggable={false}
            />
          ) : (
            <Image
              src={bannerImageSrc}
              alt='페이지 이미지'
              width={233}
              height={142}
              className='h-[142px] w-[233px] rounded-lg object-cover'
              draggable={false}
              onError={() => setHasBannerError(true)}
            />
          )
        )}

        {/* 뱃지 리스트 */}
        <div className='absolute bottom-2 left-2 flex gap-1'>
          <div className='text-size-caption1 flex gap-[2px] rounded-md bg-[#0F141A] px-2 py-1 text-neutral-100 opacity-70'>
            <Icon icon='Naver' className='h-[16px] w-[16px]' />
            리뷰 {reviewCount}개
          </div>
          {memoDate && (
            <div className='text-size-caption1 flex gap-[2px] rounded-md bg-[#0F141A] px-2 py-1 text-neutral-100 opacity-70'>
              <Icon icon='Note' className='h-[16px] w-[16px]' />
              {memoDate} 노트
            </div>
          )}
        </div>
      </div>
      <div className='mb-3'>
        {/* 내용 영역 */}
        <div className='flex justify-between'>
          <span className='body1-extrabold'>{title}</span>
          <BookmarkToggleIcon id={id} bookmarked={bookmarked} entryPoint='map' confirmRemove={confirmRemoveBookmark} />
        </div>
        <span className='body2-regular text-text-tertiary'>
          {ctg
            .split(',')
            .map((tag) => CTAG_MAP[tag.trim() as keyof typeof CTAG_MAP])
            .filter(Boolean)
            .join(' ・ ')}
        </span>
        <div>
          <span className='body2-bold mr-1 inline-block min-w-[52px]'>{dist.toFixed(2)}km</span>
          <span className='body2-regular text-text-tertiary'>{roadAddress}</span>
        </div>
        {businessStatus?.code && (
          <div>
            <span className='body2-bold text-text-accent mr-1 inline-block min-w-13'>
              {BUSINESS_STATUS_LABELS[businessStatus.code]}
            </span>
            <span className='body2-regular text-text-tertiary'>{businessStatus.description || operationDescription}</span>
          </div>
        )}
        <div>
          <span className='body2-bold mr-1 inline-block min-w-13'>이용요금</span>
          <span className='body2-bold'>{price.toLocaleString()}원~</span>
        </div>
      </div>

      <ServiceBadgesTruncated serviceTags={serviceTags} pickupType={pickupType} />
    </div>
  );
};

export { KindergartenNearCard };
