import { METHODS } from '@knockdog/bridge-core';

interface ProbeArgs {
  isNative: boolean;
  request: (method: string, params: unknown, options?: { timeoutMs?: number }) => Promise<unknown>;
}

/** 앱이 화면 녹화를 지원하는지 묻는다. 브라우저·옛 앱(메서드 없음)·시간 초과는 모두 `false`. */
async function probeRecordingSupport({ isNative, request }: ProbeArgs): Promise<boolean> {
  if (!isNative) return false;
  try {
    const result = (await request(METHODS.analyticsGetRecordingSupport, {}, { timeoutMs: 3000 })) as
      | { supported?: boolean }
      | undefined;
    return result?.supported === true;
  } catch {
    return false;
  }
}

export { probeRecordingSupport };
