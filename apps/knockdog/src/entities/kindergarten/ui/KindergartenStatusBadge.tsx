import { Verified } from '@knockdog/icons';
import { cn } from '@knockdog/ui/lib';

type KindergartenStatusBadgeVariant = 'verified' | 'attending' | 'attended';

interface KindergartenStatusBadgeProps {
  variant: KindergartenStatusBadgeVariant;
  className?: string;
}

const STATUS_BADGE_LABELS: Record<KindergartenStatusBadgeVariant, string> = {
  verified: '똑독 인증',
  attending: '다니는 중',
  attended: '다녔던 곳',
};

const STATUS_BADGE_CLASS_NAMES: Record<KindergartenStatusBadgeVariant, string> = {
  verified: 'bg-fill-primary-50 text-text-accent gap-x0_5 pl-x1_5 pr-x2',
  attending: 'bg-fill-secondary-0 text-text-accent ring-primitive-orange-300 px-x2 ring-1 ring-inset',
  attended: 'bg-fill-secondary-100 text-text-secondary px-x2',
};

/**
 * 유치원 인증·연결 상태 뱃지 (Figma Status Badge)
 * - verified: 똑독 인증 유치원
 * - attending: 현재 연결된 유치원(다니는 중)
 * - attended: 연결 해제 이력만 있는 유치원(다녔던 곳)
 */
function KindergartenStatusBadge({ variant, className }: KindergartenStatusBadgeProps) {
  return (
    <span
      className={cn(
        // Figma 세로 패딩 3px, 글자 line-height 18px(caption1-semibold 기본 16px)이라 24px 높이를 맞춘다.
        'radius-r1 caption1-semibold inline-flex shrink-0 items-center py-[3px] leading-[18px] whitespace-nowrap',
        STATUS_BADGE_CLASS_NAMES[variant],
        className
      )}
    >
      {variant === 'verified' && <Verified className='size-x4 shrink-0' aria-hidden='true' />}
      {STATUS_BADGE_LABELS[variant]}
    </span>
  );
}

export { KindergartenStatusBadge };
export type { KindergartenStatusBadgeVariant };
