import { describe, expect, it } from 'vitest';

import { isUpdateRequired, nextUpdateRequired } from './isUpdateRequired';

describe('isUpdateRequired', () => {
  it('최소 버전보다 낮으면 true', () => expect(isUpdateRequired('4.0.0', '4.1.0')).toBe(true));
  it('같으면 false', () => expect(isUpdateRequired('4.1.0', '4.1.0')).toBe(false));
  it('최소 버전이 없으면 false', () => expect(isUpdateRequired('4.0.0', null)).toBe(false));
  it('앱 버전을 읽을 수 없으면 false', () => expect(isUpdateRequired('abc', '4.1.0')).toBe(false));
});

describe('nextUpdateRequired', () => {
  it('이전 true + 확인 실패 → 유지', () => expect(nextUpdateRequired(true, { ok: false })).toBe(true));
  it('이전 true + 최소 버전이 낮아져 통과 → false', () =>
    expect(nextUpdateRequired(true, { ok: true, appVersion: '4.1.0', minVersion: '4.0.0' })).toBe(false));
  it('이전 false + 확인 실패 → false', () => expect(nextUpdateRequired(false, { ok: false })).toBe(false));
  it('이전 false + 필요 판정 → true', () =>
    expect(nextUpdateRequired(false, { ok: true, appVersion: '4.0.0', minVersion: '4.1.0' })).toBe(true));
});
