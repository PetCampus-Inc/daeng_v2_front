import { isDemoModeActive } from './demoModeCookie';
import { toast } from '@shared/ui/toast';

const BLOCKED_MESSAGE = '체험 중에는 사용할 수 없는 기능이에요';

/** 체험에서 갈 수 있는 화면. 로그인 화면은 세션이 끊겼을 때를 위해 열어 둔다. */
const ALLOWED_PATHS = [
  /^\/owner$/,
  /^\/owner\/daily$/,
  /^\/owner\/daily\/notice\/\d+$/,
  /^\/owner\/members$/,
  /^\/owner\/members\/\d+$/,
  /^\/owner\/members\/\d+\/ticket-charge$/,
  /^\/owner\/members\/\d+\/tickets\/\d+$/,
  /^\/owner\/news$/,
  /^\/owner\/news\/write$/,
  /^\/owner\/news\/\d+$/,
  /^\/auth\//,
];

/** 체험에서 갈 수 있는 주소인지 확인한다. 쿼리·해시는 보지 않는다. */
function isDemoAllowedPath(pathname: string) {
  const path = pathname.split(/[?#]/)[0] ?? '';

  return ALLOWED_PATHS.some((pattern) => pattern.test(path));
}

/** 체험에서 쓸 수 없는 기능을 눌렀을 때의 안내. 화면의 실패 토스트가 덮지 못하게 우선으로 띄운다. */
function showDemoBlockedToast() {
  toast.priority({
    shape: 'rounded',
    position: 'bottom',
    // 앱 토스트는 디자인의 아이콘을 그리지 못해 앱에서도 웹으로 그린다.
    isWebOnly: true,
    title: (
      <span className='flex items-center gap-2'>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src='/images/owner-tour/toast-info.svg' alt='' className='size-5 shrink-0' />
        {BLOCKED_MESSAGE}
      </span>
    ),
  });
}

/** 체험 중 갈 수 없는 화면으로의 이동이면 안내하고 true를 돌려준다. */
function blockDemoNavigation(pathname: string) {
  if (!isDemoModeActive() || isDemoAllowedPath(pathname)) return false;

  showDemoBlockedToast();
  return true;
}

export { blockDemoNavigation, isDemoAllowedPath, showDemoBlockedToast };
