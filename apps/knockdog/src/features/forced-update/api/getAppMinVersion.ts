import { api, type ApiResponse } from '@shared/api';

interface AppMinVersion {
  ios: string | null;
  android: string | null;
}

/** `GET` - 플랫폼별 앱 최소 버전(로그인 없이 호출 가능). 정해지지 않은 플랫폼은 `null`. */
async function getAppMinVersion(): Promise<AppMinVersion> {
  const response = await api.get('app/min-version').json<ApiResponse<AppMinVersion>>();
  return response.data;
}

export { getAppMinVersion, type AppMinVersion };
