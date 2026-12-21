'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { GUARDIAN_NAV_ITEMS, OWNER_NAV_ITEMS } from '@widgets/bottom-nav-bar/config/navitem';
import { useShowOwnerBottomNav } from '@features/role-conversion';
import { useRequiredTermsConsentOverlayStore } from '@features/required-terms-consent';
import { BOTTOM_NAV_ATTRIBUTE } from '@shared/constants';
import { isNativeWebView } from '@shared/lib';
import { blockDemoNavigation, isDemoAllowedPath } from '@shared/lib/demo-mode';
import { useWebBottomNavStore } from '@shared/store';

function navItemTestId(href: string) {
  if (href === '/') return 'bottom-nav-home';
  return `bottom-nav-${href.replace(/^\//, '').replace(/\//g, '-')}`;
}

function isActiveNavItem(pathname: string, href: string) {
  if (href === '/' || href === '/owner') {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function BottomNavBarLinks() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isSearchResult =
    pathname === '/' &&
    searchParams.get('saved') !== 'true' &&
    (searchParams.get('searchResult') === '1' || !!searchParams.get('query'));
  const showOwnerBottomNav = useShowOwnerBottomNav();
  const isTermsOverlayOpen = useRequiredTermsConsentOverlayStore((state) => state.isBlockingOverlayOpen);
  const isFilterBottomSheetOpen = useWebBottomNavStore((state) => state.isFilterBottomSheetOpen);
  const isMapDetailSheetOpen = useWebBottomNavStore((state) => state.isMapDetailSheetOpen);
  const isSaveOverlayOpen = useWebBottomNavStore((state) => state.isSaveOverlayOpen);
  const navItems = showOwnerBottomNav ? OWNER_NAV_ITEMS : GUARDIAN_NAV_ITEMS;
  const bottomNavMarkerProps = { [BOTTOM_NAV_ATTRIBUTE]: '' };

  if (
    isTermsOverlayOpen ||
    isFilterBottomSheetOpen ||
    isMapDetailSheetOpen ||
    isSearchResult ||
    (pathname === '/save' && isSaveOverlayOpen)
  ) {
    return null;
  }

  return (
    <div className='bg-bg-0 fixed inset-x-0 bottom-0 z-99 mx-auto w-full max-w-120 pb-(--bottom-nav-inset)'>
      <nav
        {...bottomNavMarkerProps}
        data-testid='bottom-nav'
        data-nav-mode={showOwnerBottomNav ? 'owner' : 'guardian'}
        className='border-t-line-100 bg-bg-0 relative flex h-(--bottom-nav-content-height) w-full border-t px-3 text-center shadow-[0px_-2px_12px_0px_rgba(0,0,0,0.05)]'
      >
        {navItems.map((item) => {
          const isActive = isActiveNavItem(pathname, item.href);
          const iconColorClassName = isActive ? 'text-fill-primary-500' : 'text-text-caption';
          const labelColorClassName = isActive ? 'text-fill-primary-500' : 'text-text-tertiary';

          return (
            <Link
              key={item.href}
              href={item.href}
              data-testid={navItemTestId(item.href)}
              data-demo-allowed={isDemoAllowedPath(item.href) ? '' : undefined}
              onClick={(event) => {
                if (blockDemoNavigation(item.href)) event.preventDefault();
              }}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-y-1 transition-colors duration-100 motion-reduce:transition-none',
                labelColorClassName
              )}
            >
              <div className='flex size-6 items-center justify-center'>
                {'iconSources' in item ? (
                  <Image
                    alt=''
                    width={21}
                    height={21}
                    src={isActive ? item.iconSources.active : item.iconSources.inactive}
                  />
                ) : (
                  <Icon
                    icon={item.icon}
                    className={cn(
                      'transition-colors duration-100 motion-reduce:transition-none',
                      iconColorClassName,
                      item.iconClassName
                    )}
                  />
                )}
              </div>
              <span
                className={cn(
                  'caption1-semibold leading-[18px] tracking-normal',
                  showOwnerBottomNav && 'tracking-[-0.02em]'
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function BottomNavBarContent() {
  if (isNativeWebView()) {
    return null;
  }

  return <BottomNavBarLinks />;
}

export const BottomNavBar = dynamic(() => Promise.resolve(BottomNavBarContent), {
  ssr: false,
});
