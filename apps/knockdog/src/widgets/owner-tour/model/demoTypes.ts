import type { CheckinoutStatus } from '@entities/owner-attendance-checkinout';
import type { AttendanceRecordCondition, AttendanceRecordPoop } from '@entities/owner-attendance-record';

interface DemoTicket {
  ticketId: number;
  name: string;
  status: 'SCHEDULED' | 'IN_USE';
  remainingCount: number;
  chargeCount: number;
  startDate: string;
  chargedOn: string;
  expiresOn: string | null;
}

interface DemoPet {
  petId: number;
  name: string;
  attendanceProfileImage?: string;
  guardianName: string;
  breed: string;
  weight: number;
  gender: 'MALE' | 'FEMALE';
  birthYear: number;
  /** false면 연결 승인 대기 중 */
  isApproved: boolean;
  isRejected: boolean;
  tickets: DemoTicket[];
  attendance: {
    status: CheckinoutStatus;
    reservedTime: string;
    requestMemo: string | null;
    isFirstAttendance: boolean;
    checkInAt: string | null;
    checkOutAt: string | null;
  } | null;
  record: {
    condition: AttendanceRecordCondition | null;
    snack: string;
    poop: AttendanceRecordPoop | null;
    poopMemo: string;
    note: string;
    status: 'DRAFT' | 'SENT';
  } | null;
}

interface DemoNews {
  id: number;
  title: string;
  body: string;
  isNotice: boolean;
  createdAt: string;
  images: { url: string; originalFilename: string }[];
  readCount: number;
}

interface DemoComment {
  id: number;
  petId: number;
  parentId: number | null;
  authorType: 'GUARDIAN' | 'OWNER';
  authorName: string;
  content: string;
  createdAt: string;
}

/** 체험에서 세는 기능 4개 */
type DemoTask = 'notice' | 'approval' | 'charge' | 'news';

/** `done`은 마쳤지만 완료 토스트를 아직 못 보여준 상태 */
type DemoTaskState = 'todo' | 'done' | 'shown';

interface DemoDb {
  userId: string;
  pets: DemoPet[];
  news: DemoNews[];
  comments: DemoComment[];
  isPendingBannerDismissed: boolean;
  tasks: Record<DemoTask, DemoTaskState>;
  isChipTipDismissed: boolean;
  /** 안내한 대상을 이미 눌러서 다시 강조하지 않는 것들 */
  dismissedTourKeys: string[];
  /** 화면에 남겨 둘 완료 안내. 버튼을 누르거나 다음 단계 화면에 가면 비운다. */
  openGuide: DemoTask | null;
  /** 새 id를 만들 때 쓰는 번호 */
  sequence: number;
  /** 체험에서 방금 충전한 이용권. 사용 내역 안내 말풍선이 가리킨다. */
  chargedTicketId: number | null;
  /** 체험에서 승인한 원생. 승인 안내의 '다음'이 이 원생의 프로필로 간다. */
  approvedPetId: number | null;
}

export type { DemoComment, DemoDb, DemoNews, DemoPet, DemoTask, DemoTaskState, DemoTicket };
