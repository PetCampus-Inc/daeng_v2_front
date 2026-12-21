'use client';

import { Icon } from '@knockdog/ui';

import type { GuardianAlbumPhoto } from '@entities/guardian-album';
import { AlbumImage } from '@shared/ui/album-image';
import { guardianDailyNoticeContent } from '@views/guardian-daily-notice-page/config/guardianDailyNoticeContent';
import { NOTICE_ALBUM_PREVIEW_LIMIT } from '@views/guardian-daily-notice-page/model/useGuardianDailyNoticeDayAlbum';

interface GuardianDailyNoticeAlbumSectionProps {
  photos: GuardianAlbumPhoto[];
  photoCount: number;
  hasError?: boolean;
  /** 앨범보기 헤더/chevron — 해당일 모아보기 */
  onAlbumClick: () => void;
  /** 개별 썸네일 — 해당 사진 상세 */
  onPhotoClick: (photoId: string) => void;
}

function GuardianDailyNoticeAlbumSection({
  photos,
  photoCount,
  hasError = false,
  onAlbumClick,
  onPhotoClick,
}: GuardianDailyNoticeAlbumSectionProps) {
  const content = guardianDailyNoticeContent;
  if (!hasError && photos.length === 0) return null;

  const previewPhotos = photos.slice(0, NOTICE_ALBUM_PREVIEW_LIMIT);
  const remainingCount = Math.max(photoCount - previewPhotos.length, 0);

  return (
    <div className='flex w-full flex-col gap-3'>
      <button
        type='button'
        className='flex w-full items-center justify-between'
        onClick={onAlbumClick}
        aria-label={content.albumViewAriaLabel}
      >
        <span className='body2-semibold text-text-primary'>{content.albumViewLabel}</span>
        <Icon icon='ChevronRight' className='text-text-primary size-5' aria-hidden='true' />
      </button>

      {hasError ? (
        <div className='bg-bg-50 radius-r1 flex h-[82px] w-full items-center justify-center'>
          <div className='flex items-center gap-1'>
            <Icon icon='InfoLine' className='text-text-caption size-6 shrink-0' aria-hidden='true' />
            <p className='label-semibold text-text-caption'>{content.albumLoadErrorMessage}</p>
          </div>
        </div>
      ) : (
        <div className='grid w-full grid-cols-4 gap-2.5'>
          {previewPhotos.map((photo, index) => {
            const isOverflowTile = remainingCount > 0 && index === previewPhotos.length - 1;

            return (
              <button
                key={photo.id}
                type='button'
                className='relative aspect-square min-w-0 overflow-hidden rounded text-left'
                aria-label={isOverflowTile ? content.albumViewAriaLabel : content.albumPhotoAriaLabel}
                onClick={() => {
                  if (isOverflowTile) {
                    onAlbumClick();
                    return;
                  }
                  onPhotoClick(photo.id);
                }}
              >
                <AlbumImage src={photo.url} className='bg-fill-secondary-100 absolute inset-0' />
                {isOverflowTile ? (
                  <div className='bg-dim-70 absolute inset-0 z-10 flex items-center justify-center rounded'>
                    <span className='body2-regular text-text-primary-inverse'>
                      {content.albumOverflowLabel(remainingCount)}
                    </span>
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { GuardianDailyNoticeAlbumSection };
