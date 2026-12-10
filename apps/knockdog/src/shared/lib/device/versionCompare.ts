/**
 * 버전 문자열을 정규화 (v1.0.000 -> 1.0)
 */
function normalizeVersion(version: string): string {
  return version.replace(/^v/i, '').replace(/\.0+$/, '');
}

/**
 * 버전 비교 (currentVersion이 latestVersion보다 낮으면 true)
 */
function isVersionOutdated(currentVersion: string, latestVersion: string): boolean {
  const current = normalizeVersion(currentVersion).split('.').map(Number);
  const latest = normalizeVersion(latestVersion).split('.').map(Number);

  for (let i = 0; i < Math.max(current.length, latest.length); i++) {
    const currentPart = current[i] || 0;
    const latestPart = latest[i] || 0;

    if (currentPart < latestPart) return true;
    if (currentPart > latestPart) return false;
  }

  return false;
}

export { normalizeVersion, isVersionOutdated };
