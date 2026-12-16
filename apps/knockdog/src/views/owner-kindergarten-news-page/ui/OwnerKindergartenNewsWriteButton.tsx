'use client';

import { FloatingActionButton } from '@knockdog/ui';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { route } from '@shared/constants/route';
import { useStackNavigation } from '@shared/lib/bridge';

interface OwnerKindergartenNewsWriteButtonProps {
  onClick?: () => void;
}

/** 앨범 업로드 FAB와 동일 스펙 (Plus / extended=false / primarySolid) */
function OwnerKindergartenNewsWriteButton({ onClick }: OwnerKindergartenNewsWriteButtonProps) {
  const { push } = useStackNavigation();

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }

    void push({
      pathname: route.owner.news.write.root,
    });
  };

  return (
    <FloatingActionButton
      type='button'
      icon='Plus'
      label={ownerKindergartenNewsContent.writeButtonLabel}
      extended={false}
      aria-label={ownerKindergartenNewsContent.writeButtonLabel}
      className='absolute right-4 bottom-5 z-10'
      data-tour='news-write'
      data-demo-allowed
      onClick={handleClick}
    />
  );
}

export { OwnerKindergartenNewsWriteButton };
