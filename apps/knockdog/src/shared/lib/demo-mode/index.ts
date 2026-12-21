/**
 * 원장 둘러보기(체험 모드)의 공통 스위치.
 *
 * - 켜짐 표시는 만료일 없는 세션 쿠키다. 모든 WebView가 함께 읽고, 앱(브라우저)을 완전히 끄면 사라진다.
 * - 체험 중에는 `registerDemoRequestHandler`로 등록한 가짜 서버가 API 요청에 대신 응답한다.
 *   shared는 features를 import할 수 없어, features 쪽에서 여기에 등록한다.
 */
export { demoRequestInterceptor, registerDemoRequestHandler, type DemoRequestHandler } from './demoRequest';
export { blockDemoNavigation, isDemoAllowedPath, showDemoBlockedToast } from './demoNavigation';
export { DEMO_FROM_APPROVAL_QUERY_KEY, isDemoModeActive, setDemoMode } from './demoModeCookie';
