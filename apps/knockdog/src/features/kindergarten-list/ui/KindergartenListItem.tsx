import { Icon, IconButton } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { ReviewRating, ServiceBadgesTruncated, type KindergartenListItem as KindergartenResult } from '@entities/kindergarten';
import { useBottomSheetSnapIndex } from '@shared/lib';
import { useStackNavigation } from '@shared/lib/bridge';

import { useIsListBookmarkPending } from '../model/useListBookmarkToggle';
import { BannerImageSlider } from './BannerImageSlider';

const OPERATING_STATUSES = ['영업 전', '영업 중', '영업 종료', '오늘 휴무'];

interface KindergartenListItemProps extends Pick<KindergartenResult,
  'id' | 'title' | 'banner' | 'ctg' | 'dist' | 'serviceTags' | 'pickupType' | 'rating' | 'reviewCount' | 'verified' | 'memo' | 'bookmarked'
> {
  businessStatus?: KindergartenResult['businessStatus'];
  savedMode?: boolean;
  onSelect?: () => void;
  onBookmarkClick?: (id: string, bookmarked: boolean) => void;
}

const KindergartenListItem = ({
  id, title, banner, ctg, dist, businessStatus, serviceTags, pickupType,
  rating, reviewCount, verified, memo, bookmarked = false, savedMode = false, onBookmarkClick, onSelect,
}: KindergartenListItemProps) => {
  const { pushForResult } = useStackNavigation();
  const { setSnapIndex } = useBottomSheetSnapIndex();
  const isBookmarkPending = useIsListBookmarkPending(id);
  const statusTitle = businessStatus?.title?.replace(/\s/g, '') ?? '';
  const operatingStatus = OPERATING_STATUSES.find((label) => statusTitle.startsWith(label.replace(/\s/g, '')));
  const hasRating = rating != null && reviewCount != null && Number.isFinite(rating) && Number.isFinite(reviewCount);

  const handleCardClick = async () => {
    if (onSelect) {
      onSelect();
      return;
    }
    const isMoveHome = await pushForResult({
      pathname: `/kindergarten/${id}`,
      params: { entrySource: 'kindergarten-list', expectsNavigationResult: true },
    });
    if (isMoveHome) setSnapIndex(0);
  };

  return (
    <article
      data-testid={onSelect ? `kindergarten-address-item-${id}` : `kindergarten-list-item-${id}`}
      className='gap-x3 py-x4 relative flex flex-col'
    >
      <button type='button' className='absolute inset-0 z-10 cursor-pointer' aria-label={title} onClick={handleCardClick} />
      <div className='gap-x3 flex items-center'>
        <BannerImageSlider name={title} slides={banner} onClick={handleCardClick} />
        <div className='gap-x1 flex min-w-0 flex-1 flex-col'>
          <div className='gap-x1 flex h-6 min-w-0 items-center pr-8'>
            <h3 className='body1-extrabold text-text-primary max-w-[120px] min-w-0 truncate'>{title}</h3>
            {verified && <Icon icon='Verified' aria-label='똑독 인증' className='size-[22px] shrink-0' />}
          </div>
          {(operatingStatus || hasRating) && (
            <div className='gap-x1 body2-semibold text-text-secondary flex items-center'>
              {operatingStatus && <span>{operatingStatus}</span>}
              {operatingStatus && hasRating && <span aria-hidden='true'>·</span>}
              <ReviewRating rating={rating} reviewCount={reviewCount} compact />
            </div>
          )}
          <div className='gap-x1 body2-regular text-text-secondary flex min-w-0 items-center'>
            {dist && <span className='body2-semibold shrink-0'>{dist}</span>}
            {dist && ctg && <span aria-hidden='true'>·</span>}
            <span className='truncate'>{ctg}</span>
          </div>
          <ServiceBadgesTruncated serviceTags={serviceTags} pickupType={pickupType} compact />
        </div>
      </div>

      {onBookmarkClick && (
        <IconButton
          type='button'
          icon={bookmarked ? 'BookmarkFill' : 'BookmarkLine'}
          aria-label={bookmarked ? '저장 해제' : '저장하기'}
          aria-pressed={bookmarked}
          aria-busy={isBookmarkPending}
          disabled={isBookmarkPending}
          className={cn(
            'absolute top-4 -right-[9px] z-20 h-6 w-8',
            bookmarked ? (savedMode ? 'text-fill-secondary-700' : 'text-text-accent') : 'text-text-tertiary'
          )}
          iconClassName='size-7'
          onClick={() => onBookmarkClick(id, bookmarked)}
        />
      )}

      {memo?.content && (
        <div className='bg-fill-secondary-50 radius-r2 px-x2 py-1.5'>
          <p className='body2-regular text-text-secondary line-clamp-2 break-words'>{memo.content}</p>
        </div>
      )}
    </article>
  );
};

export { KindergartenListItem };
