import { isVersionOutdated } from '@shared/lib/device/versionCompare';

type UpdateCheck = { ok: true; appVersion: string; minVersion: string | null } | { ok: false };

const VERSION_PATTERN = /^v?\d+(\.\d+)*$/i;

/** 앱 버전이 최소 버전보다 낮은가. 최소 버전이 없거나 어느 한쪽을 읽을 수 없으면 `false`. */
function isUpdateRequired(appVersion: string, minVersion: string | null): boolean {
  if (!minVersion || !VERSION_PATTERN.test(appVersion) || !VERSION_PATTERN.test(minVersion)) return false;
  return isVersionOutdated(appVersion, minVersion);
}

/** 확인에 실패했을 때는 이전 판정을 유지하고, 성공하면 새 판정으로 바꾼다. */
function nextUpdateRequired(previous: boolean, check: UpdateCheck): boolean {
  if (!check.ok) return previous;
  return isUpdateRequired(check.appVersion, check.minVersion);
}

export { isUpdateRequired, nextUpdateRequired, type UpdateCheck };
