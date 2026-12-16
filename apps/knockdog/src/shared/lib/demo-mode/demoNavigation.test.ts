import { describe, expect, it } from 'vitest';

import { isDemoAllowedPath } from './demoNavigation';

describe('체험에서 갈 수 있는 화면', () => {
  it.each([
    '/owner',
    '/owner/daily',
    '/owner/daily?tab=today-attendance',
    '/owner/daily/notice/9000201',
    '/owner/members',
    '/owner/members/9000401',
    '/owner/members/9000401/ticket-charge',
    '/owner/members/9000401/tickets/900000001',
    '/owner/news',
    '/owner/news/write',
    '/owner/news/900000002',
  ])('%s 는 열린다', (path) => {
    expect(isDemoAllowedPath(path)).toBe(true);
  });

  it.each([
    '/',
    '/mypage',
    '/owner/album',
    '/owner/daily/notice/template',
    '/owner/members/9000401/tickets',
    '/owner/news/search',
    '/owner/news/900000002/edit',
    '/notification',
    '/ownerx',
  ])('%s 는 막힌다', (path) => {
    expect(isDemoAllowedPath(path)).toBe(false);
  });
});
