import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, View } from 'react-native';
import { NavigationContainer, type NavigationState, type PartialState } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context'; // ★ SafeAreaProvider 사용
import { PortalProvider } from '@gorhom/portal'; // ★ 포털
import { clearExitArm } from './bridges/lib/androidTabBackNavigation';
import { navigationRef } from './bridges/lib/navigationRef';
import { ToastProvider } from './components/toast'; // ★ 토스트 프로바이더 (네이티브 구현)
import { initializeKakaoSDK } from '@react-native-kakao/core';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { RootStackNavigator, useLinking } from './components/navigation';
import { PushNotificationProvider } from './components/PushNotificationProvider';
import { BlockingOverlay } from './features/blocking-overlay';
import { pushCoordinator } from './lib/pushCoordinator';
import { useBottomTabBarVisibilityStore } from './bridges/model/bottomTabBarVisibilityStore';

// 앱 시작 시 스플래시 자동 숨김 방지
SplashScreen.preventAutoHideAsync().catch(() => { });

export default function App() {
  const [appIsReady, setAppIsReady] = useState(false);
  const linking = useLinking();
  const previousRootRouteNameRef = useRef<string | null>(null);
  const previousTabKeyRef = useRef<string | null>(null);
  const appStateRef = useRef(AppState.currentState);

  const kakaoNativeAppKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY || '';
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';
  const webClientId = process.env.EXPO_PUBLIC_ANDROID_CLIENT_ID || '';

  useEffect(() => {
    // Kakao SDK 초기화
    initializeKakaoSDK(kakaoNativeAppKey);

    // Google SDK 초기화
    GoogleSignin.configure({ iosClientId, webClientId });
  }, []);

  // AOS: 다른 BackHandler가 false를 반환해도 Activity finish 되지 않도록 최후 방어
  // (먼저 등록 → 역순 호출상 마지막에 실행). 실제 종료는 BackHandler.exitApp()만.
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await Font.loadAsync({
          'SUIT-Thin': require('./assets/fonts/SUIT-Thin.ttf'),
          'SUIT-ExtraLight': require('./assets/fonts/SUIT-ExtraLight.ttf'),
          'SUIT-Light': require('./assets/fonts/SUIT-Light.ttf'),
          'SUIT-Regular': require('./assets/fonts/SUIT-Regular.ttf'),
          'SUIT-Medium': require('./assets/fonts/SUIT-Medium.ttf'),
          'SUIT-SemiBold': require('./assets/fonts/SUIT-SemiBold.ttf'),
          'SUIT-Bold': require('./assets/fonts/SUIT-Bold.ttf'),
          'SUIT-ExtraBold': require('./assets/fonts/SUIT-ExtraBold.ttf'),
          'SUIT-Heavy': require('./assets/fonts/SUIT-Heavy.ttf'),
        });

        // UX용 최소 노출 시간(선택)
        await new Promise((r) => setTimeout(r, 350));
      } finally {
        setAppIsReady(true);
      }
    })();
  }, []);

  // 루트 레이아웃이 그려지면 스플래시 숨김
  const onLayoutRootView = useCallback(async () => {
    if (appIsReady) {
      await SplashScreen.hideAsync().catch(() => { });
    }
  }, [appIsReady]);

  const restoreBottomTabBarIfTabs = useCallback(
    (state?: NavigationState | PartialState<NavigationState>) => {
      const navigationState = state ?? navigationRef.getRootState();
      const currentRootRouteName = navigationState?.routes?.[navigationState.index ?? 0]?.name;

      if (currentRootRouteName !== 'Tabs') return;

      useBottomTabBarVisibilityStore.getState().setVisible(true);
      useBottomTabBarVisibilityStore.getState().setDimmed(false);
    },
    []
  );

  const handleNavigationStateChange = useCallback(
    (state: NavigationState | PartialState<NavigationState> | undefined) => {
      const currentRootRoute = state?.routes?.[state.index ?? 0];
      const currentRootRouteName = currentRootRoute?.name;
      const tabState = currentRootRoute?.state;
      const currentTabKey = tabState?.routes[tabState.index ?? 0]?.key ?? null;

      // Tabs↔Stack 전환 시 홈 exit arm이 남아 다음 back에 토스트 없이 종료되는 것 방지
      if (
        previousRootRouteNameRef.current &&
        currentRootRouteName &&
        previousRootRouteNameRef.current !== currentRootRouteName
      ) {
        clearExitArm();
      }

      // 다른 탭으로 이동하거나 Stack에서 복귀하면 이전 화면의 GNB 상태를 초기화한다.
      if (
        currentRootRouteName === 'Tabs' &&
        (previousRootRouteNameRef.current === 'Stack' || previousTabKeyRef.current !== currentTabKey)
      ) {
        restoreBottomTabBarIfTabs(state);
      }

      previousRootRouteNameRef.current = currentRootRouteName ?? null;
      previousTabKeyRef.current = currentTabKey;
    },
    [restoreBottomTabBarIfTabs]
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const previousAppState = appStateRef.current;
      appStateRef.current = nextAppState;

      // Safari·카카오톡 등 외부 앱을 다녀온 뒤 앱이 foreground로 돌아오는 경우를 처리한다.
      if (previousAppState === 'background' && nextAppState === 'active') {
        restoreBottomTabBarIfTabs();
      }
    });

    return () => subscription.remove();
  }, [restoreBottomTabBarIfTabs]);

  // 준비 전엔 네이티브 스플래시 유지(리액트 트리 렌더 안 함)
  if (!appIsReady) {
    return null;
  }

  return (
    // 제스처가 최상단을 감싸야 스와이프-투-디스미스 제스처가 안정적으로 동작
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* 세이프에어리어를 먼저 공급 (토스트 뷰포트가 bottom inset을 사용) */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {/* 포털 루트: 토스트가 네비게이션 위 레이어로 뜨도록 */}
        <PortalProvider>
          {/* 상태바는 취향에 따라 */}
          <StatusBar style='dark' />
          {/* onLayout에서 스플래시 숨김 */}
          <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
            {/* 토스트 프로바이더가 네비게이션 바/스크린 “밖”에 있어야 어디서든 toast() 가능 */}
            <ToastProvider>
              <NavigationContainer
                ref={navigationRef}
                linking={linking}
                onReady={() => {
                  const state = navigationRef.getRootState();
                  const rootRoute = state?.routes?.[state.index ?? 0];
                  previousRootRouteNameRef.current = rootRoute?.name ?? null;
                  const tabState = rootRoute?.state;
                  previousTabKeyRef.current = tabState?.routes[tabState.index ?? 0]?.key ?? null;
                  pushCoordinator.markNavigationReady();
                }}
                onStateChange={handleNavigationStateChange}
              >
                <PushNotificationProvider />
                <RootStackNavigator />
              </NavigationContainer>
              <BlockingOverlay />
            </ToastProvider>
          </View>
        </PortalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
