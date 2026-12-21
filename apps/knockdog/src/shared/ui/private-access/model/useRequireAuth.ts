'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { usePathname } from 'next/navigation';

import { useUserStore } from '@entities/user';
import { isPublicUnauthenticatedPath } from '@shared/lib/auth/isPublicUnauthenticatedPath';
import { navigateToLogin } from '@shared/lib/bridge';
import { tokenUtils } from '@shared/utils';

async function rehydrateUserStore() {
  await useUserStore.persist?.rehydrate?.();
}

/**
 * access 토큰이 없을 때 refresh 쿠키로 세션을 복구하는 bootstrap(KD3-886).
 * WebView 스토리지 정리 등으로 localStorage만 비어도 refresh 쿠키(30일)가
 * 살아 있으면 로그인 화면으로 보내지 않고 세션을 이어간다.
 * 여러 컴포넌트가 동시에 마운트돼도 재발급 요청은 한 번만 보낸다.
 */
let bootstrapPromise: Promise<boolean> | null = null;
let bootstrapAttempted = false;

export async function bootstrapSessionFromRefreshCookie(): Promise<boolean> {
  if (tokenUtils.hasAccessToken()) return true;
  if (bootstrapPromise) return bootstrapPromise;
  if (bootstrapAttempted) return false;

  bootstrapAttempted = true;
  bootstrapPromise = (async () => {
    try {
      // 순환 참조를 피하려고 필요한 시점에 동적으로 불러온다.
      const { postTokenReissue } = await import('@shared/api/endpoint/auth');
      const response = await postTokenReissue();
      const authorization = response.headers.get('authorization');
      if (!authorization) return false;

      tokenUtils.setAccessToken(tokenUtils.removeBearerPrefix(authorization));

      // access만 복구하고 user가 비어 있으면 useUserInfoQuery가 userId 없이
      // 비활성화되고 원장 역할 판정이 끝나지 않는다. 현재 유저를 조회해
      // 스토어까지 채운 뒤에야 복구 성공으로 본다(KD3-886).
      if (!useUserStore.getState().user) {
        const { getUserInfo, toUser } = await import('@entities/user');
        const userInfo = await getUserInfo();
        if (!userInfo?.data) return false;
        useUserStore.getState().setUser(toUser(userInfo.data));
      }
      return true;
    } catch {
      return false;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

/** 인증이 확인되면 다음 세션 소실 때 다시 bootstrap을 시도할 수 있게 초기화한다. */
export function resetBootstrapAttempt() {
  bootstrapAttempted = false;
}

export function useRequireAuth(onAuthError?: (error: Error) => void): boolean {
  const user = useUserStore((state) => state.user);
  const [isBootstrapped, setIsBootstrapped] = useState(false);
  const isNavigatingRef = useRef(false);
  const isRehydratingRef = useRef(false);
  const pathname = usePathname();

  const checkAuth = useCallback(() => {
    return !!useUserStore.getState().user || tokenUtils.hasAccessToken();
  }, []);

  // isBootstrapped는 재렌더 트리거일 뿐 인증 증거가 아니다. 로그아웃 후에도
  // true로 남아 게이트를 통과시키지 않도록 실제 세션으로만 판정한다.
  const hasAuth = !!user || tokenUtils.hasAccessToken();
  void isBootstrapped;

  // 인증이 확인되면 다음 세션 소실 때 다시 bootstrap을 시도할 수 있게 초기화한다.
  useEffect(() => {
    if (hasAuth) resetBootstrapAttempt();
  }, [hasAuth]);

  const ensureAuth = useCallback(async () => {
    if (checkAuth()) return true;
    const restored = await bootstrapSessionFromRefreshCookie();
    if (restored) setIsBootstrapped(true);
    return restored || checkAuth();
  }, [checkAuth]);

  const handleLogin = useCallback(async () => {
    if (isNavigatingRef.current) return;
    if (isPublicUnauthenticatedPath(pathname)) return;

    isNavigatingRef.current = true;

    try {
      // reset으로 로그인만 남김 — 뒤로가기 시 비로그인 탭 복귀 방지
      await navigateToLogin();
    } catch (error) {
      const errorInstance = error instanceof Error ? error : new Error(String(error));

      if (onAuthError) {
        onAuthError(errorInstance);
      }
    } finally {
      isNavigatingRef.current = false;
    }
  }, [pathname, onAuthError]);

  useEffect(() => {
    if (hasAuth) return;
    if (isPublicUnauthenticatedPath(pathname)) return;
    // access가 없어도 refresh 쿠키가 살아 있으면 복구 후에만 로그인으로 보낸다.
    ensureAuth()
      .then((restored) => {
        if (!restored) return handleLogin();
        return undefined;
      })
      .catch(() => undefined);
  }, [hasAuth, handleLogin, ensureAuth, pathname]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      // 빠른 탭 전환 직후 백그라운드→포그라운드 복귀 시 visibilitychange가 짧은 간격으로
      // 여러 번 발생할 수 있다. rehydrate가 겹쳐 실행되면 먼저 시작된 rehydrate가 나중
      // 것보다 늦게 끝나며 최신 user 상태를 stale 값으로 덮어써 원장/보호자 뷰가
      // 오락가락하는 원인이 될 수 있어, 진행 중에는 새 rehydrate를 건너뛴다.
      if (isRehydratingRef.current) return;

      isRehydratingRef.current = true;

      rehydrateUserStore()
        .then(() => ensureAuth())
        .then((currentAuth) => {
          if (!currentAuth && !isNavigatingRef.current) {
            return handleLogin();
          }
          return undefined;
        })
        .catch(() => undefined)
        .finally(() => {
          isRehydratingRef.current = false;
        });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [ensureAuth, handleLogin]);

  return hasAuth;
}
