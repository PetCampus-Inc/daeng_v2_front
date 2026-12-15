import { describe, expect, it } from 'vitest';

import { toKindergartenSelectOptionsFromConnections } from '@views/guardian-kindergarten-page/model/toKindergartenSelectOptions';
import { toGuardianSchoolConnections } from '@entities/guardian-home';

describe('유치원 선택 옵션의 이용 기간', () => {
  it('첫 연결일부터 마지막 등원일까지를 노출 범위로 사용한다', () => {
    const [connection] = toGuardianSchoolConnections({
      connections: [
        {
          schoolPetMembershipId: 11,
          schoolId: 7,
          status: 'DISCONNECTED',
          connectedAt: '2026-03-10',
          disconnectedAt: '2026-12-10',
          firstConnectedAt: '2026-01-05',
          lastAttendedDate: '2026-11-28',
        },
      ],
    });

    expect(toKindergartenSelectOptionsFromConnections([connection!])).toMatchObject([
      {
        schoolId: '7',
        attendedFrom: '2026-01-05',
        attendedUntil: '2026-11-28',
      },
    ]);
  });

  it('추가 필드가 없으면 기존 연결일과 해제일을 사용한다', () => {
    const [connection] = toGuardianSchoolConnections({
      connections: [
        {
          schoolPetMembershipId: 12,
          schoolId: 8,
          status: 'DISCONNECTED',
          connectedAt: '2026-02-01',
          disconnectedAt: '2026-09-30',
        },
      ],
    });

    expect(toKindergartenSelectOptionsFromConnections([connection!])).toMatchObject([
      {
        schoolId: '8',
        attendedFrom: '2026-02-01',
        attendedUntil: '2026-09-30',
      },
    ]);
  });
});
