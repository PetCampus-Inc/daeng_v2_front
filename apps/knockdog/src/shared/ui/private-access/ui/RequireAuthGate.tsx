'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { useUserStore } from '@entities/user';
import { isPublicUnauthenticatedPath } from '@shared/lib/auth/isPublicUnauthenticatedPath';
import { navigateToLogin } from '@shared/lib/bridge';
import { tokenUtils } from '@shared/utils';

import { bootstrapSessionFromRefreshCookie, resetBootstrapAttempt } from '../model/useRequireAuth';

function hasAuthSession() {
  return !!useUserStore.getState().user || tokenUtils.hasAccessToken();
}

interface RequireAuthGateProps {
  children: ReactNode;
}

function RequireAuthGate({ children }: RequireAuthGateProps) {
  const pathname = usePathname();
  const user = useUserStore((state) => state.user);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isBootstrapped, setIsBootstrapped] = useState(false);
  const isPublicPath = isPublicUnauthenticatedPath(pathname);
  // isBootstrapped는 재렌더 트리거일 뿐 인증 증거가 아니다(로그아웃 후 sticky 방지).
  const hasAuth = hasAuthSession();
  void isBootstrapped;

  useEffect(() => {
    if (useUserStore.persist?.hasHydrated?.()) {
      setIsHydrated(true);
      return;
    }

    const unsubscribe = useUserStore.persist?.onFinishHydration?.(() => {
      setIsHydrated(true);
    });

    return unsubscribe;
  }, []);

  // 인증이 확인되면 다음 세션 소실 때 다시 bootstrap을 시도할 수 있게 초기화한다.
  useEffect(() => {
    if (hasAuth) resetBootstrapAttempt();
  }, [hasAuth]);

  useEffect(() => {
    if (!isHydrated) return;
    if (isPublicPath) return;
    if (hasAuthSession()) return;

    // localStorage가 비어도 refresh 쿠키가 살아 있으면 복구를 먼저 기다리고,
    // 복구에 실패했을 때만 로그인으로 보낸다(KD3-886).
    // 게이트가 먼저 리다이렉트하면 자식의 useRequireAuth bootstrap이 실행되지 않는다.
    let cancelled = false;
    bootstrapSessionFromRefreshCookie()
      .then((restored) => {
        if (cancelled) return undefined;
        if (restored || hasAuthSession()) {
          setIsBootstrapped(true);
          return undefined;
        }
        return navigateToLogin();
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [isHydrated, isPublicPath, user, isBootstrapped]);

  if (isPublicPath) return children;

  if (!isHydrated) return null;
  if (!hasAuth) return null;

  return children;
}

export { RequireAuthGate };
