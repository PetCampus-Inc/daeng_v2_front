import { StackActions } from '@react-navigation/native';
import type { RefObject } from 'react';
import type WebView from 'react-native-webview';
import { serializeForJS } from '@knockdog/bridge-native';
import { BRIDGE_VERSION } from '@knockdog/bridge-core';
import { navigationRef } from '@/bridges/lib/navigationRef';
import { tabWebViewStore } from '@/bridges/model/tabWebViewStore';
import type { TabName } from '@/bridges/lib/tabRoutes';
import { API_URL } from '@/constants/apiUrl';
import { resolvePushDestination, type PushDestination } from './pushPayload';

function kstDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function toStackWebUrl(path: string) {
  const base = (API_URL ?? '').replace(/\/$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

/** 콜드 마운트 웹뷰에 강아지/뷰모드 선택을 주입하는 재시도 설정.
 * 안드로이드는 콜드스타트 시 웹뷰 JS 하이드레이션이 iOS보다 느린 경우가 많아,
 * 기존 1.8초(300ms×6회) 창 안에 못 뜨면 조용히 씹혔다. 4.5초(300ms×15회)로 늘려
 * 저사양 기기의 느린 하이드레이션도 창 안에 들어오게 한다. */
const INJECT_RETRY_MAX_ATTEMPTS = 15;
const INJECT_RETRY_INTERVAL_MS = 300;

type WebRef = RefObject<WebView>;

/** 보호자 전용 / 원장 전용 탭. Mypage처럼 양쪽이 공유하는 탭은 포함하지 않는다 —
 * 이동한 탭 이름만으로 컨텍스트를 판별할 수 있는 경우에만 쓴다. */
const GUARDIAN_ONLY_TABS: readonly TabName[] = ['Explore', 'Save', 'Reserve', 'Kindergarten'];
const OWNER_ONLY_TABS: readonly TabName[] = ['OwnerHome', 'OwnerDaily', 'OwnerAlbum', 'OwnerMembers'];

class PushCoordinator {
  private currentToken: string | null = null;
  private platform: 'IOS' | 'ANDROID' = 'IOS';
  private readyWebViews = new Set<WebRef>();
  private activeWebView: WebRef | null = null;
  private navigationReady = false;
  private pendingDestination: PushDestination | null = null;
  private lastDestinationKey: string | null = null;
  private lastDestinationAt = 0;
  private notificationPermissionGrantedListeners = new Set<() => void>();

  onNotificationPermissionGranted(listener: () => void) {
    this.notificationPermissionGrantedListeners.add(listener);
    return () => this.notificationPermissionGrantedListeners.delete(listener);
  }

  notifyNotificationPermissionGranted() {
    this.notificationPermissionGrantedListeners.forEach((listener) => listener());
  }

  setToken(token: string, platform: 'IOS' | 'ANDROID') {
    if (!token) return;
    this.currentToken = token;
    this.platform = platform;
    if (__DEV__) {
      console.info('[PushDevice] native fcm token ready', {
        platform,
        hasActiveWebView: Boolean(this.activeWebView?.current),
      });
    }
    this.sendToken(this.activeWebView);
  }

  markSessionReady(webRef: WebRef) {
    this.readyWebViews.add(webRef);
    this.activeWebView = webRef;
    if (__DEV__) {
      console.info('[PushDevice] push.sessionReady received — delivering token to webview', {
        hasToken: Boolean(this.currentToken),
      });
    }
    this.sendToken(webRef);
    this.flushNavigation();
  }

  removeSessionWebView(webRef: WebRef) {
    this.readyWebViews.delete(webRef);
    if (this.activeWebView !== webRef) return;

    this.activeWebView = [...this.readyWebViews].at(-1) ?? null;
  }

  markNavigationReady() {
    this.navigationReady = true;
    this.flushNavigation();
  }

  enqueueNavigation(payload: unknown) {
    const destination = resolvePushDestination(payload);
    const destinationKey = this.toDestinationKey(destination);
    const now = Date.now();

    // FCM 탭 이벤트와 foreground 로컬 알림 탭 이벤트가 같은 payload로 연속 도착할 수 있다.
    if (destinationKey === this.lastDestinationKey && now - this.lastDestinationAt < 1_000) return;

    this.lastDestinationKey = destinationKey;
    this.lastDestinationAt = now;
    this.pendingDestination = destination;
    this.flushNavigation();
  }

  private sendToken(webRef: WebRef | null) {
    const nativeWebView = webRef?.current;
    if (!this.currentToken || !nativeWebView) return;
    const message = {
      id: `evt-${Date.now()}`,
      type: 'event' as const,
      event: 'push.fcmToken',
      payload: { token: this.currentToken, platform: this.platform },
      meta: { v: BRIDGE_VERSION, source: 'native' as const, ts: Date.now() },
    };

    try {
      nativeWebView.injectJavaScript(`window.__bridge?.receive(${serializeForJS(message)}); true;`);
      if (__DEV__) {
        console.info('[PushDevice] fcm token delivered to webview', { platform: this.platform });
      }
    } catch (error) {
      if (__DEV__) console.warn('[PushDevice] token delivery failed', error);
    }
  }

  private flushNavigation() {
    if (!this.pendingDestination || !this.navigationReady || !this.activeWebView?.current || !navigationRef.isReady())
      return;

    const destination = this.pendingDestination;
    this.pendingDestination = null;

    if (destination.kind === 'receivedNeighborKnocks') {
      navigationRef.navigate('Tabs', { screen: 'Explore' });
      this.applyGuardianViewForDestination('Explore');
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl('/dog-neighbors?received=1') }));
      return;
    }

    if (destination.kind === 'attendanceComment') {
      const { audience, petId, date, schoolId, attendanceRecordId, commentId } = destination;
      const path = audience === 'OWNER' ? '/owner/daily/notice/' + petId : '/kindergarten/notice';
      const params = new URLSearchParams({ petId, date, schoolId, attendanceRecordId, commentId, source: 'push' });
      const tabName = audience === 'OWNER' ? 'OwnerDaily' : 'Kindergarten';
      navigationRef.navigate('Tabs', { screen: tabName });
      this.applyGuardianViewForDestination(tabName, path);
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(path + '?' + params) }));
      return;
    }
    if (destination.kind === 'attendanceRecord') {
      const params = new URLSearchParams({
        petId: destination.petId,
        date: destination.date,
        source: 'push',
      });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(`/kindergarten/notice?${params}`) }));
      return;
    }

    if (destination.kind === 'guardianKindergarten') {
      navigationRef.navigate('Tabs', { screen: 'Kindergarten' });
      this.setKindergartenTabPet(destination.petId, destination.date);
      this.applyGuardianViewForDestination('Kindergarten');
      return;
    }

    if (destination.kind === 'ownerMemberApprovals') {
      navigationRef.navigate('Tabs', { screen: 'OwnerMembers' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl('/owner/members/approval') }));
      this.applyGuardianViewForDestination('OwnerMembers');
      return;
    }

    if (destination.kind === 'connectionApplyStatus') {
      const stackPath = '/guardian/connection-apply/status';
      navigationRef.navigate('Tabs', { screen: 'Mypage' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(stackPath) }));
      // Mypage는 원장/보호자 공용 탭이라 탭 이름만으로는 컨텍스트를 못 정하므로,
      // 실제로 여는 스택 경로(보호자 전용)를 같이 넘겨 판별한다.
      this.applyGuardianViewForDestination('Mypage', stackPath);
      return;
    }

    if (destination.kind === 'kindergartenNews') {
      const params = new URLSearchParams({ source: 'push' });
      if (destination.schoolId) params.set('schoolId', destination.schoolId);
      const path = `/kindergarten/news/${destination.newsId}?${params.toString()}`;
      navigationRef.navigate('Tabs', { screen: 'Kindergarten' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(path) }));
      this.applyGuardianViewForDestination('Kindergarten');
      return;
    }

    if (destination.kind === 'guardianReservation') {
      navigationRef.navigate('Tabs', { screen: 'Reserve' });
      this.applyGuardianViewForDestination('Reserve');
      this.replaceTabQuery('Reserve', {
        source: 'push',
        ...(destination.petId ? { pushPetId: destination.petId } : {}),
      });
      return;
    }

    if (destination.kind === 'guardianReservationDetail') {
      const params = new URLSearchParams({
        dogId: destination.petId,
        reservationId: destination.reservationId,
      });
      navigationRef.navigate('Tabs', { screen: 'Reserve' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(`/reservation/detail?${params}`) }));
      this.applyGuardianViewForDestination('Reserve');
      this.setSelectedGuardianPet('Reserve', destination.petId);
      return;
    }

    if (destination.kind === 'guardianTicketDetail') {
      const params = new URLSearchParams({ dogId: destination.petId });
      navigationRef.navigate('Tabs', { screen: 'Reserve' });
      navigationRef.dispatch(
        StackActions.push('Stack', {
          path: toStackWebUrl(`/reservation/tickets/${destination.ticketId}?${params}`),
        })
      );
      this.applyGuardianViewForDestination('Reserve');
      this.setSelectedGuardianPet('Reserve', destination.petId);
      return;
    }

    if (destination.kind === 'guardianConnectionHistory') {
      navigationRef.navigate('Tabs', { screen: 'Kindergarten' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl('/kindergarten/connection-history') }));
      this.applyGuardianViewForDestination('Kindergarten');
      return;
    }

    if (destination.kind === 'ownerMembers') {
      navigationRef.navigate('Tabs', { screen: 'OwnerMembers' });
      this.applyGuardianViewForDestination('OwnerMembers');
      return;
    }

    if (destination.kind === 'ownerExpiringMembers') {
      navigationRef.navigate('Tabs', { screen: 'OwnerMembers' });
      this.applyGuardianViewForDestination('OwnerMembers');
      this.replaceTabQuery('OwnerMembers', { filter: 'expiring', source: 'push' });
      return;
    }

    if (destination.kind === 'ownerDailyAttendanceList') {
      navigationRef.navigate('Tabs', { screen: 'OwnerDaily' });
      this.applyGuardianViewForDestination('OwnerDaily');
      this.replaceTabQuery('OwnerDaily', {
        tab: 'attendance-list',
        date: destination.date ?? null,
        source: 'push',
      });
      return;
    }

    if (destination.kind === 'ownerNoticeWrite') {
      const params = new URLSearchParams();
      if (destination.date) {
        params.set('date', destination.date);
        if (destination.date < kstDateKey()) params.set('expired', 'true');
      }
      const query = params.toString();
      const path = `/owner/daily/notice/${destination.petId}${query ? `?${query}` : ''}`;
      navigationRef.navigate('Tabs', { screen: 'OwnerDaily' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(path) }));
      this.applyGuardianViewForDestination('OwnerDaily', path);
      return;
    }

    if (destination.kind === 'inquiryDetail') {
      navigationRef.dispatch(
        StackActions.push('Stack', { path: toStackWebUrl(`/mypage/inquiry/${destination.inquiryId}`) })
      );
      return;
    }

    if (destination.kind === 'album') {
      const params = new URLSearchParams({
        schoolId: destination.schoolId,
        date: destination.date,
      });
      navigationRef.navigate('Tabs', { screen: 'Kindergarten' });
      navigationRef.dispatch(StackActions.push('Stack', { path: toStackWebUrl(`/kindergarten/album?${params}`) }));
      this.applyGuardianViewForDestination('Kindergarten');
      // 알림함 진입 시(useNotificationInboxDeepLink.ts)와 동일하게, 강아지가 있으면
      // 똑독로그 탭에서 보고 있는 강아지도 같이 맞춰준다.
      if (destination.petId) this.setSelectedGuardianPet('Kindergarten', destination.petId);
      return;
    }

    navigationRef.navigate('Tabs', { screen: 'Explore' });
  }

  /** 알림함(useNotificationInboxDeepLink)과 같은 쿼리. filter=expiring. */
  private replaceTabQuery(tabName: TabName, query: Record<string, string | null>, attempt = 0) {
    const webView = tabWebViewStore.get(tabName)?.current;
    if (webView) {
      const serializedQuery = serializeForJS(query);
      webView.injectJavaScript(`
        (function() {
          var query = ${serializedQuery};
          var url = new URL(window.location.href);
          Object.keys(query).forEach(function(key) {
            if (query[key] == null || query[key] === '') url.searchParams.delete(key);
            else url.searchParams.set(key, query[key]);
          });
          history.replaceState(null, '', url.pathname + url.search + url.hash);
          window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
        })(); true;
      `);
      return;
    }

    if (attempt < INJECT_RETRY_MAX_ATTEMPTS) {
      setTimeout(() => this.replaceTabQuery(tabName, query, attempt + 1), INJECT_RETRY_INTERVAL_MS);
    }
  }

  /** 콜드 마운트인 Kindergarten 탭은 ref가 생겨도 페이지 JS가 아직 안 떴을 수 있어, 한 번만
   * 주입하면 조용히 씹힐 수 있다. ref를 찾을 때까지만 반복 재시도한다. */
  private setKindergartenTabPet(petId: string, _date?: string, attempt = 0) {
    const kindergartenWebView = tabWebViewStore.get('Kindergarten')?.current;
    if (kindergartenWebView) {
      const serializedPetId = serializeForJS(petId);
      kindergartenWebView.injectJavaScript(`
        (function() {
          var petId = ${serializedPetId};
          var url = new URL(window.location.href);
          url.searchParams.set('pushPetId', petId);
          url.searchParams.set('source', 'push');
          url.searchParams.delete('pushDate');
          history.replaceState(null, '', url.pathname + url.search + url.hash);
          window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
        })(); true;
      `);
      return;
    }

    if (attempt < INJECT_RETRY_MAX_ATTEMPTS) {
      setTimeout(() => this.setKindergartenTabPet(petId, _date, attempt + 1), INJECT_RETRY_INTERVAL_MS);
    }
  }

  /** 이동한 탭 이름(필요하면 함께 여는 스택 경로)만 보고 보호자/원장 컨텍스트를
   * 판별해 prefersGuardianView를 맞춘다. 목적지 종류가 새로 추가돼도 여기 한 곳만
   * 맞으면 되므로, 케이스마다 개별적으로 처리를 깜빡여서 생기던 문제("이 알림만
   * 다른 탭으로 이동하면 원장으로 되돌아간다")를 원천적으로 막는다.
   *
   * Mypage처럼 탭 이름만으론 판별 안 되는 공용 탭은 stackPath(예: '/guardian/...',
   * '/owner/...')로 판별한다. 그래도 안 되면(둘 다 애매하면) 기존 선호도를 그대로 둔다. */
  private applyGuardianViewForDestination(tabName: TabName, stackPath?: string) {
    let value: boolean | null = null;

    if (GUARDIAN_ONLY_TABS.includes(tabName)) value = true;
    else if (OWNER_ONLY_TABS.includes(tabName)) value = false;

    if (value === null && stackPath) {
      if (stackPath.startsWith('/guardian/') || stackPath.startsWith('/compare')) value = true;
      else if (stackPath.startsWith('/owner/')) value = false;
    }

    if (value === null) return;
    this.setPrefersGuardianView(tabName, value);
  }

  /** 푸시가 원장/보호자 전용 탭으로 강제 이동시킨 뒤, 다른 탭으로 넘어가도
   * 모드가 되돌아가지 않도록 웹 쪽의 뷰 선호도를 같이 맞춘다.
   *
   * 콜드 마운트인 탭은 이 시점에 웹뷰 ref는 있어도 페이지 JS가 아직 안 떴을 수 있다.
   * ref를 찾을 때까지만 반복 재시도한다. */
  private setPrefersGuardianView(tabName: TabName, value: boolean, attempt = 0) {
    const webView = tabWebViewStore.get(tabName)?.current;
    if (webView) {
      webView.injectJavaScript(`
        (function() {
          try {
            localStorage.setItem('MYPAGE_ROLE_VIEW', JSON.stringify({ state: { prefersGuardianView: ${value} }, version: 0 }));
          } catch (e) {}
          if (window.__knockdogSetPrefersGuardianView) window.__knockdogSetPrefersGuardianView(${value});
        })(); true;
      `);
      return;
    }

    if (attempt < INJECT_RETRY_MAX_ATTEMPTS) {
      setTimeout(() => this.setPrefersGuardianView(tabName, value, attempt + 1), INJECT_RETRY_INTERVAL_MS);
    }
  }

  /** 알림함(useNotificationInboxDeepLink.ts album case)과 동일하게, 유치원 탭에서
   * 보고 있는 강아지(useGuardianSelectedPetStore)를 앨범 알림이 가리키는 강아지로 맞춘다.
   * knockdog:guardian-selected-pet 이벤트는 이미 웹 쪽에 리스너가 준비돼 있다
   * (useGuardianSelectedPetStore.ts). 콜드 마운트 대비 localStorage도 같이 써둔다. */
  private setSelectedGuardianPet(tabName: TabName, petId: string, attempt = 0) {
    const webView = tabWebViewStore.get(tabName)?.current;
    if (webView) {
      const serializedPetId = serializeForJS(petId);
      webView.injectJavaScript(`
        (function() {
          var petId = ${serializedPetId};
          try {
            localStorage.setItem('GUARDIAN_SELECTED_PET', JSON.stringify({ state: { selectedPetId: petId }, version: 0 }));
          } catch (e) {}
          window.dispatchEvent(new CustomEvent('knockdog:guardian-selected-pet', { detail: { petId: petId } }));
        })(); true;
      `);
      return;
    }

    if (attempt < INJECT_RETRY_MAX_ATTEMPTS) {
      setTimeout(() => this.setSelectedGuardianPet(tabName, petId, attempt + 1), INJECT_RETRY_INTERVAL_MS);
    }
  }

  private toDestinationKey(destination: PushDestination) {
    if (destination.kind !== 'fallback') return destination.dedupeKey;
    return 'fallback';
  }
}

export const pushCoordinator = new PushCoordinator();
