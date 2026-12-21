import { describe, expect, test } from 'vitest';

import { toGuardianSchoolRecords } from './guardianSchoolRecords';

describe('출결 기록 날짜 키', () => {
  test('API 달력 날짜를 KST 날짜 키로 유지한다', () => {
    const records = toGuardianSchoolRecords({
      days: [{ date: '2026-12-15', checkInAt: [2026, 12, 15, 0, 30] }],
    });

    expect(records.days[0]?.dateKey).toBe('2026-12-15');
  });
});
