import { describe, expect, it } from 'vitest';

import { hasReachedNextStep } from './hasReachedNextStep';

describe('hasReachedNextStep', () => {
  it.each([
    ['notice', '/owner'],
    ['notice', '/owner/members'],
    ['approval', '/owner/members/3'],
    ['approval', '/owner/members/3/ticket-charge'],
    ['charge', '/owner'],
    ['charge', '/owner/news'],
  ] as const)('%s 안내는 %s에 오면 치운다', (task, pathname) => {
    expect(hasReachedNextStep(task, pathname)).toBe(true);
  });

  it.each([
    ['notice', '/owner/daily'],
    ['notice', '/owner/daily/notice/3'],
    ['approval', '/owner'],
    ['approval', '/owner/members'],
    ['charge', '/owner/members/3'],
    ['charge', '/owner/members'],
    ['news', '/owner'],
  ] as const)('%s 안내는 %s에서는 남긴다', (task, pathname) => {
    expect(hasReachedNextStep(task, pathname)).toBe(false);
  });
});
