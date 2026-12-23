import { describe, expect, test } from 'vitest';

import { isPublicUnauthenticatedPath } from './isPublicUnauthenticatedPath';

describe('isPublicUnauthenticatedPath', () => {
  test.each([
    '/terms',
    '/terms/',
    '/terms/privacy',
    '/terms/service',
    '/terms/location',
    '/terms/analytics',
    '/terms/privacy?versionId=2',
    '/open',
    '/auth/login',
    '/permission',
  ])('비로그인 공개 경로 %s', (pathname) => {
    expect(isPublicUnauthenticatedPath(pathname)).toBe(true);
  });

  test.each(['/', '/terms-other', '/mypage', '/settings/terms', null, undefined])('공개 경로가 아닌 %s', (pathname) => {
    expect(isPublicUnauthenticatedPath(pathname)).toBe(false);
  });
});
