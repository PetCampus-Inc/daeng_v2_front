import { expect, test, vi } from 'vitest';

import { getTodayWalkMission } from './walkMission';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@shared/api', () => ({ api: { get } }));

test.each([{ date: [2026, 12, 14] }, { date: '2026-12-14' }])('오늘의 미션 날짜를 YYYY-MM-DD로 반환한다 ($date)', async ({ date }) => {
  const payload = {
    data: {
      date,
      status: 'NOT_SELECTED',
      walkMissionId: null,
      mission: null,
      remainingRedraws: 3,
      photoKey: null,
      photoUrl: null,
      remainingGenerations: 3,
      diaryBlockedReason: null,
      pets: [{ petId: 2, hasDiaryToday: false }],
    },
    status: 200,
    responseTime: [2026, 12, 14, 18, 0, 29, 54009058],
  };
  get.mockReturnValue({ json: async () => payload });

  await expect(getTodayWalkMission()).resolves.toMatchObject({ ...payload.data, date: '2026-12-14' });
});
