import { Icon, type IconProps } from '@knockdog/ui';

interface IconTitleProps {
  icon: IconProps['icon'];
  title: string;
}

/**
 * 아이콘 + 타이틀 행 (Figma: map_kindergarten details_title with icon).
 * 아이콘 18px / 컬러 line-400, 타이틀 body1-bold text-primary, 간격 8px.
 */
const IconTitle = ({ icon, title }: IconTitleProps) => {
  return (
    <div className='gap-x2 flex items-center'>
      <Icon icon={icon} className='size-x4_5 text-line-400 shrink-0' aria-hidden />
      <span className='body1-bold text-text-primary'>{title}</span>
    </div>
  );
};

export { IconTitle };
export type { IconTitleProps };
