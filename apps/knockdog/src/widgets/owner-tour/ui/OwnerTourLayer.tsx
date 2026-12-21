'use client';

/**
 * 둘러보기 전역 층. 루트 레이아웃에 한 번 올린다.
 * 가짜 서버 등록, 칩·말풍선·완료 안내, 범위 밖 차단, 종료 처리를 맡는다.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import { handleDemoRequest } from '../api/demoServer';
import { ownerTourContent } from '../config/ownerTourContent';
import { getTooltipSteps } from '../config/tourTooltips';
import { hasReachedNextStep } from '../lib/hasReachedNextStep';
import { followTourTarget } from '../lib/scrollToTourTarget';
import { isBlockedInDemo } from '../lib/isBlockedInDemo';
import { dismissTaskToast, showTaskToast } from '../lib/showTaskToast';
import { takeIsAppLaunch } from '../lib/takeIsAppLaunch';
import {
  countDoneTasks,
  markBlockedArrival,
  readDemoDb,
  setTourExitAction,
  takeBlockedArrival,
  takeTourExitAction,
  updateDemoDb,
} from '../model/demoStore';
import type { DemoTask } from '../model/demoTypes';
import { endTour } from '../model/tourSession';
import { useDemoDb } from '../model/useDemoDb';
import { useTourTarget } from '../model/useTourTarget';
import { OwnerTourAbortSheet } from './OwnerTourAbortSheet';
import { OwnerTourChipView } from './OwnerTourChipView';
import { OwnerTourEndSheet } from './OwnerTourEndSheet';
import { OwnerTourTooltip } from './OwnerTourTooltip';

import { postCompleteOwnerTour } from '@entities/user';

import { route } from '@shared/constants/route';
import { useNativeBackHandler, useStackNavigation, useTabNavigation } from '@shared/lib/bridge';
import {
  isDemoAllowedPath,
  isDemoModeActive,
  registerDemoRequestHandler,
  setDemoMode,
  showDemoBlockedToast,
} from '@shared/lib/demo-mode';
import { isNativeWebView } from '@shared/lib/device';
import { useUnsavedBrowserBackGuard } from '@shared/lib/useUnsavedBrowserBackGuard';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';

registerDemoRequestHandler(handleDemoRequest);

const TASK_COUNT = 4;

/** 칩 말풍선은 화면의 안내 말풍선보다 이만큼 늦게 띄운다(ms) */
const CHIP_TIP_DELAY = 1000;

/** 주황 그림자가 사라지는 시간(ms). globals.css의 애니메이션 시간과 같다. */
const GLOW_FADE_OUT_DURATION = 300;

/** 기능을 마친 뒤 처음 도착하는 화면과, 안내를 늦추는 시간(ms) */
const TASK_SCREENS: Record<DemoTask, { path: RegExp; delay: number }> = {
  // 알림장은 보낸 직후 화면을 다시 만들 수 있어 조금 늦게 띄운다.
  notice: { path: /^\/owner\/daily\/notice\/[^/]+$/, delay: 800 },
  approval: { path: /^\/owner\/members$/, delay: 1000 },
  charge: { path: /^\/owner\/members\/\d+$/, delay: 1000 },
  news: { path: /^\/owner\/news\/\d+$/, delay: 800 },
};

/** 앱에서 가려진 탭의 WebView인지. 가려진 화면은 안내를 띄우거나 이동하지 않는다. */
const isScreenFocused = () => window.__knockdogNativeTabFocused !== false;

function OwnerTourLayer() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { push } = useStackNavigation();
  const { navigateToTab } = useTabNavigation();
  const db = useDemoDb();
  const isActive = db !== null && isDemoModeActive();

  const [sheet, setSheet] = useState<'end' | 'abort' | null>(null);
  const [isEndDialogOpen, setIsEndDialogOpen] = useState(false);
  const [isChipExpanded, setIsChipExpanded] = useState(false);
  const [chipElement, setChipElement] = useState<HTMLDivElement | null>(null);

  const steps = useMemo(() => (isActive ? getTooltipSteps(pathname, db) : []), [db, isActive, pathname]);
  const { target, hasDialog } = useTourTarget(steps, db?.dismissedTourKeys ?? []);

  const goToGuardianMypage = useCallback(() => {
    void navigateToTab('/mypage', undefined, 'guardian');
  }, [navigateToTab]);

  const goToKindergartenSearch = useCallback(() => {
    void push({ pathname: route.roleConversion.kindergartenSearch.root });
  }, [push]);

  const remainingCount = isActive ? TASK_COUNT - countDoneTasks(db) : 0;

  // 원장 홈에서 뒤로가면 체험 밖으로 나가게 되므로, 나가기 전에 묻는다.
  // 첫 화면부터 걸면 개발 모드의 effect 이중 실행이 뒤로가기로 읽혀, 한 번 그린 뒤에 건다.
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);
  const isHomeBackGuarded = isMounted && isActive && pathname === route.owner.root;
  const { releaseAndLeave } = useUnsavedBrowserBackGuard(isHomeBackGuarded, () => handleHomeBack(), {
    immediate: true,
  });

  const isFinishingRef = useRef(false);

  /** 체험을 끝내고 보호자 마이 화면으로 간다. 이어서 할 일은 마이 화면에서 한다. */
  const finishTour = async (exitAction?: 'abort-sheet' | 'create-profile') => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;
    // 기록을 기다리는 동안 남은 안내가 다시 뜨지 않게 지운다.
    updateDemoDb((draft) => {
      draft.openGuide = null;
    });
    // 다른 WebView는 체험이 끝나자마자 회원 정보를 다시 받으므로, 완료 기록을 먼저 끝낸다.
    // 실패해도 체험은 끝낸다. 오류는 API 공통 처리에서 알린다.
    await postCompleteOwnerTour().catch(() => undefined);
    if (exitAction) setTourExitAction(exitAction);
    setSheet(null);
    setIsEndDialogOpen(false);
    // 홈에 걸어 둔 뒤로가기 가드를 걷은 뒤에 이동한다.
    releaseAndLeave(() => {
      endTour();
      isFinishingRef.current = false;
      queryClient.removeQueries();
      goToGuardianMypage();
    });
  };

  /** 체험을 끝낼지 묻는다. 4가지를 다 했으면 완료 시트를 띄운다. */
  const askToEndTour = () => {
    setIsChipExpanded(false);
    if (remainingCount === 0) setSheet('end');
    else setIsEndDialogOpen(true);
  };

  /** 원장 홈에서 뒤로가기(브라우저·안드로이드)를 눌렀을 때. 묻는 창이 이미 떠 있으면 닫기 버튼처럼 다룬다. */
  const handleHomeBack = () => {
    if (sheet === 'end') finishTour();
    else if (isEndDialogOpen) setIsEndDialogOpen(false);
    else askToEndTour();
  };
  useNativeBackHandler(handleHomeBack, isHomeBackGuarded);

  // 앱을 완전히 껐다 켜면 체험을 끝낸다. iOS는 체험 표시(세션 쿠키)가 사라지지만 안드로이드는 남는다.
  useEffect(() => {
    const isAppLaunch = takeIsAppLaunch(isNativeWebView(), window.location.pathname);
    const hasData = readDemoDb() !== null;

    if (hasData && (isAppLaunch || !isDemoModeActive())) {
      endTour();
      void queryClient.resetQueries();
      // 앱은 `내 주변`에서 시작하므로 옮기지 않는다. 웹은 원장 화면에 남을 수 있어 마이로 보낸다.
      if (!isNativeWebView()) goToGuardianMypage();
    } else if (!hasData && isDemoModeActive()) {
      setDemoMode(false);
    }
  }, [goToGuardianMypage, queryClient]);

  // 다른 WebView에서 체험이 시작·종료되면, 받아 둔 응답을 버리고 다시 받는다.
  const wasActiveRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasActiveRef.current !== null && wasActiveRef.current !== isActive) void queryClient.resetQueries();
    wasActiveRef.current = isActive;
  }, [isActive, queryClient]);

  // 체험 중에 범위 밖 화면(앱 하단 탭의 앨범·마이 등)에 도착하면 홈으로 돌려보낸다.
  useEffect(() => {
    const leaveOutOfScope = () => {
      if (!isDemoModeActive()) return;

      if (isDemoAllowedPath(window.location.pathname)) {
        if (takeBlockedArrival()) showDemoBlockedToast();
        return;
      }

      markBlockedArrival();
      void navigateToTab('/owner', undefined, 'owner');
    };

    if (isScreenFocused()) leaveOutOfScope();
    window.addEventListener('knockdog:native-tab-focus', leaveOutOfScope);
    return () => window.removeEventListener('knockdog:native-tab-focus', leaveOutOfScope);
  }, [navigateToTab, pathname]);

  // 체험을 끝낸 뒤 보호자 마이 화면에서 이어서 할 일
  useEffect(() => {
    const runExitAction = () => {
      if (window.location.pathname !== route.mypage.root || isDemoModeActive()) return;

      const action = takeTourExitAction();
      if (action === 'abort-sheet') setSheet('abort');
      if (action === 'create-profile') goToKindergartenSearch();
    };

    if (isScreenFocused()) runExitAction();
    window.addEventListener('knockdog:native-tab-focus', runExitAction);
    return () => window.removeEventListener('knockdog:native-tab-focus', runExitAction);
  }, [goToKindergartenSearch, isActive, pathname]);

  useEffect(() => {
    setIsChipExpanded(false);
    setIsEndDialogOpen(false);
  }, [pathname]);

  // 앱의 하단 탭은 웹이 눌림을 알 수 없어, 구성원 화면에 온 것을 누른 것으로 본다.
  useEffect(() => {
    if (!isActive || pathname !== route.owner.members.root) return;

    updateDemoDb((draft) => {
      if (draft.tasks.notice === 'todo' || draft.dismissedTourKeys?.includes('home-members')) return;
      draft.dismissedTourKeys = [...(draft.dismissedTourKeys ?? []), 'home-members'];
    });
  }, [isActive, pathname]);

  const pendingTask = isActive
    ? (Object.keys(TASK_SCREENS) as DemoTask[]).find(
        (task) => db.tasks[task] === 'done' && TASK_SCREENS[task].path.test(pathname)
      )
    : undefined;

  useEffect(() => {
    if (!pendingTask) return;

    const timer = window.setTimeout(() => {
      if (!isScreenFocused()) return;

      updateDemoDb((draft) => {
        draft.tasks[pendingTask] = 'shown';
        draft.openGuide = pendingTask;
      });
    }, TASK_SCREENS[pendingTask].delay);

    return () => window.clearTimeout(timer);
  }, [pendingTask]);

  // 완료 안내는 화면이 바뀌어도 남긴다. 다음 단계 화면에 오거나 버튼을 누르면 치운다.
  // 종료 확인 창·시트가 떠 있는 동안은 그 위를 덮지 않게 잠시 거둔다.
  const openGuide = isActive && !sheet && !isEndDialogOpen ? (db.openGuide ?? null) : null;

  useEffect(() => {
    if (!openGuide) return;

    const clearGuide = () =>
      updateDemoDb((draft) => {
        draft.openGuide = null;
      });
    const showGuide = () => {
      // 앱은 화면마다 WebView가 달라서, 다시 보일 때는 다른 화면에서 이미 치웠는지 저장값으로 확인한다.
      if (!isScreenFocused() || readDemoDb()?.openGuide !== openGuide) return;
      if (hasReachedNextStep(openGuide, window.location.pathname)) return clearGuide();

      showTaskToast(openGuide, () => {
        clearGuide();
        if (openGuide === 'notice' || openGuide === 'charge') void navigateToTab('/owner', undefined, 'owner');
        if (openGuide === 'news') setSheet('end');

        const approvedPetId = readDemoDb()?.approvedPetId;
        if (openGuide === 'approval' && approvedPetId) {
          void push({ pathname: route.owner.members.detail.root.replace('[id]', String(approvedPetId)) });
        }
      });
    };

    showGuide();
    window.addEventListener('knockdog:native-tab-focus', showGuide);
    return () => {
      window.removeEventListener('knockdog:native-tab-focus', showGuide);
      dismissTaskToast();
    };
  }, [navigateToTab, openGuide, pathname, push]);

  // 설계에 없는 버튼은 화면에서 처리되기 전(캡처 단계)에 막고, 말풍선 대상을 누르면 말풍선을 치운다.
  useEffect(() => {
    if (!isActive) return;

    const isOwnerScreen = pathname.startsWith(route.owner.root);
    const isBlockedTarget = (event: Event) =>
      isOwnerScreen && event.target instanceof Element && isBlockedInDemo(event.target);

    // 탭·드롭다운은 누르는 순간 동작해서, 클릭보다 먼저 막아야 한다.
    const handlePress = (event: Event) => {
      if (!isBlockedTarget(event)) return;

      event.preventDefault();
      event.stopPropagation();
    };

    const handleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;

      if (isBlockedTarget(event)) {
        event.preventDefault();
        event.stopPropagation();
        showDemoBlockedToast();
        return;
      }

      if (target?.reference instanceof Element && target.reference.contains(event.target)) {
        updateDemoDb((draft) => {
          draft.isChipTipDismissed = true;
          draft.dismissedTourKeys = [...(draft.dismissedTourKeys ?? []), target.step.key];
        });
      }
    };

    document.addEventListener('pointerdown', handlePress, true);
    document.addEventListener('mousedown', handlePress, true);
    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('pointerdown', handlePress, true);
      document.removeEventListener('mousedown', handlePress, true);
      document.removeEventListener('click', handleClick, true);
    };
  }, [isActive, pathname, target]);

  // 칩 바깥을 누르면 접는다.
  useEffect(() => {
    if (!isChipExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !chipElement?.contains(event.target)) setIsChipExpanded(false);
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [chipElement, isChipExpanded]);

  // 다음에 누를 대상에 주황 그림자를 두른다. 화면이 다시 그려도 남도록 class 대신 속성을 쓴다. (globals.css)
  useEffect(() => {
    if (!(target?.reference instanceof Element)) return;

    const element = target.reference;
    // 하단 탭바는 말풍선으로만 안내한다.
    if (element.closest('[data-testid="bottom-nav"]')) return;

    const glow = target.step.isTextGlow ? 'text' : 'box';
    element.removeAttribute('data-tour-glow-out');
    element.setAttribute('data-tour-glow', glow);

    return () => {
      element.removeAttribute('data-tour-glow');
      element.setAttribute('data-tour-glow-out', glow);
      window.setTimeout(() => element.removeAttribute('data-tour-glow-out'), GLOW_FADE_OUT_DURATION);
    };
  }, [target]);

  // 대상은 처음 한 번만 스크롤 영역 가운데로 옮긴다. 그 뒤의 스크롤은 막지 않는다.
  const scrolledStepRef = useRef('');
  useEffect(() => {
    if (!(target?.reference instanceof Element)) return;

    const scrollKey = `${pathname}:${target.step.key}`;
    if (scrolledStepRef.current === scrollKey) return;

    scrolledStepRef.current = scrollKey;
    return followTourTarget(target.reference);
  }, [pathname, target]);

  const isChipVisible = isActive && pathname.startsWith(route.owner.root) && !hasDialog;
  const isChipTipEligible = isChipVisible && pathname === route.owner.root && !db.isChipTipDismissed && !isChipExpanded;
  // 홈에 안내 말풍선이 있으면 그것이 뜬 때부터 잰다.
  const canStartChipTip = isChipTipEligible && (target !== null || steps.length === 0);
  const [isChipTipDelayed, setIsChipTipDelayed] = useState(false);

  useEffect(() => {
    if (!canStartChipTip) return;

    const timer = window.setTimeout(() => setIsChipTipDelayed(true), CHIP_TIP_DELAY);
    return () => {
      window.clearTimeout(timer);
      setIsChipTipDelayed(false);
    };
  }, [canStartChipTip]);

  const handleChipToggle = () => {
    setIsChipExpanded((isExpanded) => !isExpanded);
    updateDemoDb((draft) => {
      draft.isChipTipDismissed = true;
    });
  };

  return (
    <>
      {isChipVisible ? (
        <div
          ref={setChipElement}
          data-demo-allowed
          className='fixed top-[calc(var(--safe-area-inset-top,0px)+12px)] left-1/2 z-[100] -translate-x-1/2'
        >
          <OwnerTourChipView isExpanded={isChipExpanded} onToggle={handleChipToggle} onEnd={askToEndTour} />
        </div>
      ) : null}
      {canStartChipTip && isChipTipDelayed && chipElement ? (
        <OwnerTourTooltip reference={chipElement} placement='bottom' message={ownerTourContent.chip.tooltip} isFadeIn />
      ) : null}
      {isActive && target?.step.message ? (
        <OwnerTourTooltip
          key={target.step.key}
          reference={target.reference}
          placement={target.step.placement}
          message={target.step.message}
          fadeWhenTailLeaves={target.step.fadeWhenTailLeaves}
        />
      ) : null}
      <ConfirmDialog
        isOpen={isEndDialogOpen}
        title={ownerTourContent.endDialog.title}
        description={ownerTourContent.endDialog.getDescription(remainingCount)}
        cancelLabel={ownerTourContent.endDialog.cancel}
        confirmLabel={ownerTourContent.endDialog.confirm}
        onClose={() => setIsEndDialogOpen(false)}
        onConfirm={() => finishTour('abort-sheet')}
      />
      <OwnerTourEndSheet
        isOpen={sheet === 'end'}
        onEnd={() => finishTour()}
        onCreateProfile={() => finishTour('create-profile')}
      />
      <OwnerTourAbortSheet
        isOpen={sheet === 'abort'}
        close={() => setSheet(null)}
        onCreateProfile={() => {
          setSheet(null);
          // 닫을 때의 뒤로가기가 이동을 덮지 않도록 닫힌 뒤에 이동한다.
          window.setTimeout(goToKindergartenSearch, 0);
        }}
      />
    </>
  );
}

export { OwnerTourLayer };
