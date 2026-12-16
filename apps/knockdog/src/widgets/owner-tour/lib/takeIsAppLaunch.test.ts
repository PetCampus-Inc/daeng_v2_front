// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { takeIsAppLaunch } from './takeIsAppLaunch';

beforeEach(() => window.sessionStorage.clear());

describe('앱을 다시 켰는지', () => {
  it('앱의 새 화면이 내 주변으로 뜨면 방금 켠 것이다', () => {
    expect(takeIsAppLaunch(true, '/')).toBe(true);
  });

  it('같은 화면을 새로고침한 것은 다시 켠 것이 아니다', () => {
    takeIsAppLaunch(true, '/');

    expect(takeIsAppLaunch(true, '/')).toBe(false);
  });

  it.each([
    [true, '/owner'],
    [false, '/'],
  ])('다른 화면이 새로 뜨거나 앱이 아니면 아니다 (앱: %s, %s)', (isNativeApp, pathname) => {
    expect(takeIsAppLaunch(isNativeApp, pathname)).toBe(false);
  });
});
