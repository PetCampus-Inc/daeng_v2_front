'use client';

import { type ReactNode, type Ref } from 'react';
import { overlay } from 'overlay-kit';
import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import {
  BUSINESS_STATUS_LABELS,
  KindergartenStatusBadge,
  ReviewRating,
  resolveConnectionStatus,
  type KindergartenMain,
} from '@entities/kindergarten';
import { resolvePublicImageSrc } from '@shared/lib/utils/resolvePublicImageSrc';
import { KindergartenImageViewer } from './KindergartenImageViewer';

/** 정보 영역에 노출하는 사진 최대 장수 */
const MAX_SUMMARY_PHOTOS = 3;

type KindergartenSummaryData = Pick<
  KindergartenMain,
  | 'title'
  | 'ctg'
  | 'rating'
  | 'reviewCount'
  | 'verified'
  | 'attending'
  | 'connectionStatus'
  | 'businessStatus'
  | 'dist'
  | 'roadAddress'
  | 'banner'
>;

interface KindergartenSummaryProps extends KindergartenSummaryData {
  /** 거리 노출 여부. 바텀시트(S-01)에서만 true, 상세(S-02)에서는 숨긴다 */
  showDistance?: boolean;
  /** 운영 종료 유치원처럼 영업 상태 줄을 숨길 때 */
  hideBusinessStatus?: boolean;
  /** 제목 줄 오른쪽 버튼 영역(저장·닫기) */
  actions?: ReactNode;
  /** 유치원 이름 요소 ref. 이름이 화면 밖으로 나갔는지 감지할 때 사용 */
  titleRef?: Ref<HTMLHeadingElement>;
  /** 별점·리뷰 수 탭: 후기 탭으로 이동 */
  onReviewClick: () => void;
  /** 사진 탭 동작. 없으면 이미지 뷰어를 연다 */
  onPhotoClick?: (index: number) => void;
  className?: string;
  /** 사진 아래 영역(메모 등) */
  children?: ReactNode;
}

/**
 * 유치원 정보 영역 (바텀시트 S-01 카드, 상세 S-02 상단이 함께 쓴다)
 * 제목·종류·별점, 인증/연결 뱃지, 영업 상태·거리·주소, 사진 최대 3장 순서로 그린다.
 */
function KindergartenSummary({
  title,
  ctg,
  rating,
  reviewCount,
  verified,
  attending,
  connectionStatus,
  businessStatus,
  dist,
  roadAddress,
  banner,
  showDistance = false,
  hideBusinessStatus = false,
  actions,
  titleRef,
  onReviewClick,
  onPhotoClick,
  className,
  children,
}: KindergartenSummaryProps) {
  const photoKeys = (banner ?? []).filter(Boolean);
  const photoUrls = photoKeys.map((photoKey) => resolvePublicImageSrc(photoKey));
  const visiblePhotoUrls = photoUrls.slice(0, MAX_SUMMARY_PHOTOS);
  const resolvedConnectionStatus = resolveConnectionStatus({ connectionStatus, attending });
  const hasBadges = Boolean(verified) || resolvedConnectionStatus !== null;
  const statusCode = businessStatus?.code;
  const statusLabel = statusCode ? BUSINESS_STATUS_LABELS[statusCode] : businessStatus?.title;
  const hasRating = rating != null && reviewCount != null;
  const hasDistance = showDistance && Boolean(dist);

  /** 사진 탭: 부모가 정한 동작이 있으면 그것을, 없으면 이미지 뷰어를 연다 */
  const handlePhotoClick = (index: number) => {
    if (onPhotoClick) {
      onPhotoClick(index);
      return;
    }
    overlay.open(({ isOpen, unmount }) => (
      <KindergartenImageViewer isOpen={isOpen} images={photoUrls} initialIndex={index} onClose={unmount} />
    ));
  };

  return (
    <div className={cn('gap-x3 px-x4 flex w-full flex-col', className)}>
      {/* 제목·종류·별점 + 저장/닫기 */}
      <div className='gap-x3 flex items-center justify-between'>
        <div className='gap-x0_5 flex min-w-0 flex-1 flex-col'>
          <h2 ref={titleRef} className='h2-semibold text-text-primary truncate'>
            {title}
          </h2>
          <div className='gap-x1 flex min-w-0 items-center overflow-hidden'>
            <span className='body2-regular text-text-secondary min-w-0 shrink truncate'>{ctg}</span>
            {hasRating && (
              <>
                <span className='body2-regular text-text-caption shrink-0'>·</span>
                <ReviewRating rating={rating} reviewCount={reviewCount} onClick={onReviewClick} />
              </>
            )}
          </div>
        </div>
        {actions && <div className='gap-x3 flex shrink-0 items-center'>{actions}</div>}
      </div>

      {/* 인증·연결 뱃지 + 영업 상태·거리·주소 */}
      {(hasBadges || statusLabel || hasDistance || roadAddress) && (
        <div className='gap-x1_5 flex flex-col'>
          {hasBadges && (
            <div className='gap-x1 flex items-start'>
              {verified && <KindergartenStatusBadge variant='verified' />}
              {resolvedConnectionStatus === 'ATTENDING' && <KindergartenStatusBadge variant='attending' />}
              {resolvedConnectionStatus === 'ATTENDED' && <KindergartenStatusBadge variant='attended' />}
            </div>
          )}
          <div className='gap-x1 py-x1 flex flex-col'>
            {!hideBusinessStatus && statusLabel && (
              <div className='gap-x2 flex items-center'>
                <span className='label-semibold text-text-accent shrink-0'>{statusLabel}</span>
                <span className='body2-regular text-text-secondary min-w-0 truncate'>{businessStatus.description}</span>
              </div>
            )}
            {(hasDistance || roadAddress) && (
              <div className='gap-x2 flex items-center'>
                {hasDistance && <span className='label-semibold text-text-primary shrink-0'>{dist}</span>}
                <span className='body2-regular text-text-secondary min-w-0 truncate'>{roadAddress}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 사진 최대 3장, 없으면 그레이 배경 + 발바닥 */}
      {visiblePhotoUrls.length > 0 ? (
        <div className='gap-x1 grid grid-cols-3'>
          {visiblePhotoUrls.map((photoUrl, index) => (
            <button
              key={`${photoUrl}-${index}`}
              type='button'
              aria-label={`${title} 사진 ${index + 1} 보기`}
              className='radius-r2 bg-fill-secondary-50 h-[116px] cursor-pointer overflow-hidden'
              onClick={() => handlePhotoClick(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 목록 배너와 동일: CDN/한글 키는 Next Image remotePatterns 밖 */}
              <img
                src={photoUrl}
                alt=''
                className='size-full object-cover'
                loading='lazy'
                decoding='async'
                draggable={false}
                referrerPolicy='no-referrer'
              />
            </button>
          ))}
        </div>
      ) : (
        <div
          className='radius-r2 bg-fill-secondary-50 flex h-[116px] w-full items-center justify-center'
          aria-hidden='true'
        >
          <Icon icon='Paw' className='text-fill-secondary-300 size-8' />
        </div>
      )}

      {/* 안쪽이 비면(메모 영역이 아무것도 그리지 않을 때) 간격도 함께 사라지도록 empty:hidden */}
      {children && <div className='pt-x1 empty:hidden'>{children}</div>}
    </div>
  );
}

export { KindergartenSummary };
export type { KindergartenSummaryProps };
