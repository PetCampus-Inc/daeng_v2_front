import { describe, expect, it } from 'vitest';
import { toGuardianSchoolConnections } from '../../../entities/guardian-home/model/guardianSchoolConnection';
import { getNoticeMonths, sortNoticeSchools } from './noticeSchools';

const connections = toGuardianSchoolConnections({
  connections: [
    { schoolId: 1, status: 'DISCONNECTED', connectedAt: '2024-12-31', disconnectedAt: '2025-01-01' },
    { schoolId: 2, status: 'ACTIVE', connectedAt: '2025-04-15' },
    {
      schoolId: 1,
      status: 'DISCONNECTED',
      connectedAt: '2025-03-01',
      disconnectedAt: '2025-04-30',
      lastAttendedDate: '2025-03-28',
    },
    { schoolId: 3, status: 'PENDING' },
  ],
});
const today = new Date('2025-05-31T12:00:00+09:00');

describe('지난 알림장 유치원 선택', () => {
  it('연결 중인 유치원을 먼저 표시하고 같은 유치원은 최신 이력만 표시한다', () => {
    expect(sortNoticeSchools(connections)).toEqual([connections[1], connections[2]]);
  });
  it('연결 공백을 제외하고 마지막 등원 월을 연다', () => {
    const { available, initial } = getNoticeMonths(connections[2]!, connections, today);
    expect(available).toEqual([
      new Date(2024, 11, 1),
      new Date(2025, 0, 1),
      new Date(2025, 2, 1),
      new Date(2025, 3, 1),
    ]);
    expect(initial).toEqual(new Date(2025, 2, 1));
  });
  it('연결 중인 유치원은 이번 달까지만 조회한다', () => {
    const { available, initial } = getNoticeMonths(connections[1]!, connections, today);
    expect(available).toEqual([new Date(2025, 3, 1), new Date(2025, 4, 1)]);
    expect(initial).toEqual(new Date(2025, 4, 1));
  });
});
