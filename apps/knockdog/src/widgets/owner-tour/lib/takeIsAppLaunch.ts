const WEBVIEW_SEEN_KEY = 'knockdog-owner-tour-webview';

/**
 * 앱을 방금 켠 것인지 확인한다.
 * 앱은 항상 `내 주변`(`/`)에서 시작하고, 새 WebView만 sessionStorage가 비어 있다. (새로고침은 남는다)
 * 안드로이드 WebView는 앱을 꺼도 세션 쿠키를 남겨, 쿠키만으로는 알 수 없다.
 */
function takeIsAppLaunch(isNativeApp: boolean, pathname: string) {
  const isNewWebView = window.sessionStorage.getItem(WEBVIEW_SEEN_KEY) === null;
  window.sessionStorage.setItem(WEBVIEW_SEEN_KEY, '1');

  return isNativeApp && isNewWebView && pathname === '/';
}

export { takeIsAppLaunch };
