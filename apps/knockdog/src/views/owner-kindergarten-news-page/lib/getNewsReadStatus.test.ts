import { describe, expect, test } from 'vitest';

import { NEWS_READ_STATUS, getNewsReadStatus } from './getNewsReadStatus';

describe('소식 읽음 상태를 판단한다', () => {
  test('연결된 보호자가 없으면 읽음 수와 상관없이 보호자 없음이다', () => {
    expect(getNewsReadStatus({ readCount: 0, guardianTotalCount: 0 })).toBe(NEWS_READ_STATUS.noGuardian);
    expect(getNewsReadStatus({ readCount: 3, guardianTotalCount: 0 })).toBe(NEWS_READ_STATUS.noGuardian);
  });

  test('읽은 보호자가 0명이면 아무도 안 읽음이다', () => {
    expect(getNewsReadStatus({ readCount: 0, guardianTotalCount: 10 })).toBe(NEWS_READ_STATUS.noneRead);
  });

  test('일부만 읽었으면 일부 읽음이다', () => {
    expect(getNewsReadStatus({ readCount: 1, guardianTotalCount: 10 })).toBe(NEWS_READ_STATUS.partialRead);
    expect(getNewsReadStatus({ readCount: 9, guardianTotalCount: 10 })).toBe(NEWS_READ_STATUS.partialRead);
  });

  test('전체 보호자가 모두 읽었으면 모두 읽음이다', () => {
    expect(getNewsReadStatus({ readCount: 10, guardianTotalCount: 10 })).toBe(NEWS_READ_STATUS.allRead);
  });

  test('보호자가 1명이면 0명·1명 경계에서 상태가 바뀐다', () => {
    expect(getNewsReadStatus({ readCount: 0, guardianTotalCount: 1 })).toBe(NEWS_READ_STATUS.noneRead);
    expect(getNewsReadStatus({ readCount: 1, guardianTotalCount: 1 })).toBe(NEWS_READ_STATUS.allRead);
  });

  test('읽은 수가 전체보다 많게 와도 모두 읽음으로 본다', () => {
    expect(getNewsReadStatus({ readCount: 11, guardianTotalCount: 10 })).toBe(NEWS_READ_STATUS.allRead);
  });
});
