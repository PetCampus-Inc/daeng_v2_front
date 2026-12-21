'use client';

import { useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useBridge } from './BridgeProvider';
import { blockDemoNavigation } from '@shared/lib/demo-mode';
import { isNativeWebView } from '@shared/lib/device';
import { METHODS, makeId, BridgeEventMap } from '@knockdog/bridge-core';
import { buildHref, buildNativeFullPath, type Query } from './queryUtils';

const USER_BACK_CANCEL_REASON = 'Navigation cancelled: User navigated back without providing result';

type Params = Record<string, unknown>;

const NATIVE_PARAMS_PREFIX = 'native_nav_params:';
const NATIVE_PARAMS_TTL_MS = 5 * 60 * 1000;

interface NativeParamsEntry {
  expiresAt: number;
  params: Params;
}

const storeNativeParams = (txId: string, params: Params) => {
  try {
    const now = Date.now();
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(NATIVE_PARAMS_PREFIX)) continue;
      const entry: NativeParamsEntry | null = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (!entry || entry.expiresAt <= now) localStorage.removeItem(key);
    }
    localStorage.setItem(`${NATIVE_PARAMS_PREFIX}${txId}`, JSON.stringify({ expiresAt: now + NATIVE_PARAMS_TTL_MS, params }));
  } catch {
    // The native bridge still injects the params into history.state.
  }
};

const takeNativeParams = (txId: string): Params | null => {
  try {
    const key = `${NATIVE_PARAMS_PREFIX}${txId}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    localStorage.removeItem(key);
    const entry: NativeParamsEntry | null = JSON.parse(raw);
    return entry && entry.expiresAt > Date.now() ? entry.params : null;
  } catch {
    return null;
  }
};

type PushOptions = {
  pathname: string; // 예: '/detail'
  query?: Query; // URL에 남겨도 되는 값
  params?: Params; // 다음 스택에 전달할 데이터
  replace?: boolean;
  scroll?: boolean;
};

function useStackNavigation() {
  const router = useRouter();
  const bridge = useBridge();

  const isNative = useMemo(() => isNativeWebView(), []);

  /**
   * 내부 helper: 실제 navigation 로직 (txId를 직접 받음)
   * - push, pushForResult가 공통으로 사용
   */
  const executeNavigation = useCallback(
    async (
      method: typeof METHODS.navPush | typeof METHODS.navReplace,
      options: PushOptions,
      forcedTxId?: string | null
    ) => {
      const { pathname, query, params, replace, scroll } = options;
      if (blockDemoNavigation(pathname)) return;

      const isExternalUrl = pathname.startsWith('http://') || pathname.startsWith('https://');
      const fullPath = isExternalUrl ? pathname : buildNativeFullPath(pathname);

      // forcedTxId가 제공되면 사용, params가 있으면 새로 생성, 아니면 null
      const txId = forcedTxId !== undefined ? forcedTxId : params ? makeId() : null;

      if (isNative) {
        // 네이티브: _txId를 URL 쿼리에도 넣어 Next가 history.state를 덮어도 getCurrentTxId가 동작
        if (txId) {
          // Android WebView can inject history.state after the first page render.
          if (params && new URL(fullPath, window.location.href).origin === window.location.origin) storeNativeParams(txId, params);
          await bridge.request(method, {
            name: fullPath,
            params: {
              query: { ...query, _txId: txId },
              _txId: txId,
              ...(params && { _params: params }),
            },
          });
        } else {
          await bridge.request(method, {
            name: fullPath,
            ...(query && { params: { query } }),
          });
        }
        return;
      }

      // 웹 환경: 외부 URL은 처리할 수 없음
      if (isExternalUrl) {
        console.warn(
          '[useStackNavigation] 외부 URL은 웹 환경에서 스택 네비게이션으로 처리할 수 없습니다. 새 창으로 열립니다.'
        );
        window.open(fullPath, '_blank');
        return;
      }

      // 웹 환경
      let finalQuery = query;

      if (txId) {
        if (params) {
          sessionStorage.setItem(`nav_params_${txId}`, JSON.stringify(params));
        }
        finalQuery = { ...query, _txId: txId };
      }

      const href = buildHref(pathname, finalQuery);

      if (replace || method === METHODS.navReplace) {
        router.replace(href, { scroll });
      } else {
        router.push(href, { scroll });
      }
    },
    [bridge, router, isNative]
  );

  const push = useCallback(
    async (options: PushOptions) => {
      await executeNavigation(METHODS.navPush, options);
    },
    [executeNavigation]
  );

  const back = useCallback(async () => {
    if (isNative) {
      const result = await bridge.request<{ wentBack?: boolean }>(METHODS.navBack, {});
      return result?.wentBack === true;
    }
    router.back();
    return true;
  }, [bridge, router, isNative]);

  const replace = useCallback(
    async ({ pathname, query, params, scroll }: Omit<PushOptions, 'replace'>) => {
      await executeNavigation(METHODS.navReplace, { pathname, query, params, scroll });
    },
    [executeNavigation]
  );

  const reset = useCallback(
    async (pathname: string = '/', query?: Query, params?: Params) => {
      if (blockDemoNavigation(pathname)) return;

      const isExternalUrl = pathname.startsWith('http://') || pathname.startsWith('https://');
      const fullPath = isExternalUrl ? pathname : buildNativeFullPath(pathname);

      // params가 있으면 txId 생성
      const txId = params ? makeId() : null;

      if (isNative) {
        if (txId) {
          if (params && new URL(fullPath, window.location.href).origin === window.location.origin) storeNativeParams(txId, params);
          await bridge.request(METHODS.navReset, {
            name: fullPath,
            params: {
              query: { ...query, _txId: txId },
              _txId: txId,
              ...(params && { _params: params }),
            },
          });
        } else {
          await bridge.request(METHODS.navReset, {
            name: fullPath,
            ...(query && { params: { query } }),
          });
        }
        return;
      }

      // 웹 환경: 외부 URL은 처리할 수 없음
      if (isExternalUrl) {
        console.warn('[useStackNavigation] 외부 URL은 웹 환경에서 reset으로 처리할 수 없습니다. 새 창으로 열립니다.');
        window.open(fullPath, '_blank');
        return;
      }

      // 웹 환경
      let finalQuery = query;

      if (txId) {
        if (params) {
          sessionStorage.setItem(`nav_params_${txId}`, JSON.stringify(params));
        }
        finalQuery = { ...query, _txId: txId };
      }

      const href = buildHref(pathname, finalQuery);
      router.replace(href);
    },
    [bridge, router, isNative]
  );

  /**
   * 현재 페이지로 전달된 params를 가져옴
   */
  const getParams = useCallback(<T = Params>(): T | null => {
    if (typeof window === 'undefined') return null;

    const state = window.history.state;

    // 네이티브 환경 — history.state에 _params 또는 query에서 읽기
    if (isNative) {
      const txId = new URLSearchParams(window.location.search).get('_txId') ?? state?._txId;
      const pending = txId ? takeNativeParams(txId) : null;
      if (pending) return pending as T;
      if (state?._params) {
        return state._params as T;
      }
      // Fallback: query에서 읽기 (URL 쿼리 파라미터)
      if (state?.query) {
        return state.query as T;
      }
      return null;
    }

    // 웹 환경 — sessionStorage에서 params 읽기
    // URL query를 우선 (Next가 history.state를 덮을 수 있음)
    const urlParams = new URLSearchParams(window.location.search);
    const txId = urlParams.get('_txId') ?? state?._txId;

    if (!txId) return null;

    try {
      const stored = sessionStorage.getItem(`nav_params_${txId}`);
      if (!stored) return null;

      // 사용 후 삭제
      sessionStorage.removeItem(`nav_params_${txId}`);
      return JSON.parse(stored) as T;
    } catch (e) {
      console.error('Failed to parse params:', e);
      return null;
    }
  }, [isNative]);

  /**
   * @example
   * const result = await navigation.pushForResult<AddressData>({
   *   pathname: '/address-search',
   *   query: { type: 'manual' }
   * });
   */
  const pushForResult = useCallback(
    async <T>(options: Omit<PushOptions, 'replace'>, timeoutMs = 30_000): Promise<T | undefined> => {
      // 체험에서 막은 화면은 열리지 않아 결과가 오지 않으므로 바로 끝낸다.
      if (blockDemoNavigation(options.pathname)) return undefined;

      const txId = makeId();

      return new Promise<T | undefined>((resolve, reject) => {
        let settled = false;

        const settleCancellation = (reason?: string) => {
          settled = true;
          cleanup();
          if (reason === USER_BACK_CANCEL_REASON) {
            resolve(undefined);
          } else {
            reject(new Error(reason || 'Navigation cancelled'));
          }
        };

        const resolveFromStorage = () => {
          try {
            const raw = sessionStorage.getItem(`nav_result_${txId}`);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            sessionStorage.removeItem(`nav_result_${txId}`);
            if (!settled) {
              if (parsed?.ok) {
                settled = true;
                cleanup();
                resolve(parsed.result as T);
              } else {
                settleCancellation(parsed?.reason);
              }
            }
            return true;
          } catch (e) {
            console.error('[pushForResult] Error in resolveFromStorage:', e);
            return false;
          }
        };

        // 네이티브/브리지 이벤트(모바일)에 의존한 기존 경로
        const offResult = bridge.on('nav.result', (p: BridgeEventMap['nav.result']) => {
          if (settled || p.txId !== txId) return;
          settled = true;
          cleanup();
          resolve(p.result as T);
        });
        const offCancel = bridge.on('nav.cancel', (p: BridgeEventMap['nav.cancel']) => {
          if (settled || p.txId !== txId) return;
          settleCancellation(p.reason);
        });

        // 웹 전용 경로: 뒤로 돌아왔을 때 sessionStorage에서 복구
        const onPop = () => {
          // 부모 화면으로 돌아온 경우 URL에는 _txId가 없을 수 있어 먼저 결과를 확인한다.
          if (resolveFromStorage()) {
            return;
          }

          // 결과 없이 back → 즉시 cancel로 settle
          if (!settled) {
            settleCancellation(USER_BACK_CANCEL_REASON);
          }
        };
        const onShow = () => {
          resolveFromStorage();
        };

        window.addEventListener('popstate', onPop);
        window.addEventListener('pageshow', onShow);

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            cleanup();
            console.error(`[pushForResult] timeout ${timeoutMs}ms (txId=${txId})`);
            reject(new Error(`[pushForResult] timeout ${timeoutMs}ms (txId=${txId})`));
          }
        }, timeoutMs);

        const cleanup = () => {
          try {
            offResult?.();
            offCancel?.();
          } catch {}
          clearTimeout(timer);
          window.removeEventListener('popstate', onPop);
          window.removeEventListener('pageshow', onShow);
        };

        // 혹시 이미 저장돼 있으면(매우 드묾) 즉시 처리
        resolveFromStorage();
        // 결과 리스너를 먼저 등록하고, 이동 실패 시 같은 Promise를 종료한다.
        void executeNavigation(METHODS.navPush, options, txId).catch((error: unknown) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(error);
        });
      });
    },
    [executeNavigation, bridge]
  );

  return { push, pushForResult, back, replace, reset, getParams };
}

export { useStackNavigation };
