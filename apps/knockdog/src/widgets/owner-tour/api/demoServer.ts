/**
 * 체험 모드의 가짜 서버.
 * 원장 화면이 보내는 요청에 가상 데이터로 응답한다. 처리 결과는 체험 데이터에만 남는다.
 */
import { DEMO_OWNER_NAME, DEMO_SCHOOL_ID, DEMO_SCHOOL_NAME } from '../config/demoSeed';
import { addDays, getExpiryDateKey, getKstDateKey } from '../lib/demoDate';
import { completeDemoTask, readDemoDb, writeDemoDb } from '../model/demoStore';
import type { DemoDb, DemoNews, DemoPet, DemoTicket } from '../model/demoTypes';
import type { CheckinoutStatus } from '@entities/owner-attendance-checkinout';
import { showDemoBlockedToast } from '@shared/lib/demo-mode';

const API_PREFIX = '/api/v0/';
/** 체험 중에도 진짜 서버로 보내야 하는 쓰기 요청 (로그인 유지, 푸시 기기 등록, 둘러보기 완료 기록) */
const PASS_THROUGH_WRITE_PATHS = /^(auth\/|push-devices|app\/|mypage\/owner-tour\/complete$)/;
/** 가짜 서버가 모르는 조회라도 진짜 서버로 보내면 안 되는 원장 영역 */
const OWNER_PATHS = /^(owner\/|schools\/|attendance-|notifications)/;
const DAILY_CAPACITY = 25;
const TOTAL_GUARDIAN_COUNT = 25;
const GUARDIAN_PHONE = '010-1234-5678';
const ADDRESS = '서울 똑독구 똑독로 123길 37';
const SAMPLE_SNACK = '닭가슴살 100g';

interface DemoContext {
  db: DemoDb;
  /** 경로 정규식의 캡처 값 */
  params: string[];
  searchParams: URLSearchParams;
  body: Record<string, unknown>;
}

/** `undefined`를 돌려주면 404다. */
type DemoRoute = [method: string, path: RegExp, resolve: (context: DemoContext) => unknown];

const toJsonResponse = (status: number, code: string, data: unknown) =>
  new Response(JSON.stringify({ status, code, message: '', data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const findPet = (db: DemoDb, petId: string | undefined) => db.pets.find((pet) => String(pet.petId) === petId);

const approvedPets = (db: DemoDb) => db.pets.filter((pet) => pet.isApproved);

const pendingPets = (db: DemoDb) => db.pets.filter((pet) => !pet.isApproved && !pet.isRejected);

/** 오늘 등원 예약이 있는 원생 (예약 시간 → 이름순) */
const attendingPets = (db: DemoDb) =>
  approvedPets(db)
    .filter((pet) => pet.attendance)
    .sort(
      (first, second) =>
        first.attendance!.reservedTime.localeCompare(second.attendance!.reservedTime) ||
        first.name.localeCompare(second.name, 'ko')
    );

const countByStatus = (pets: DemoPet[], ...statuses: CheckinoutStatus[]) =>
  pets.filter((pet) => statuses.includes(pet.attendance!.status)).length;

const isSent = (pet: DemoPet) => pet.record?.status === 'SENT';

const getDaysLeft = (ticket: DemoTicket, today: string) =>
  ticket.expiresOn ? Math.round((Date.parse(ticket.expiresOn) - Date.parse(today)) / 86_400_000) : null;

const toTicketSummary = (ticket: DemoTicket) => ({
  ...ticket,
  daysLeft: getDaysLeft(ticket, getKstDateKey(new Date())),
});

const toMember = (pet: DemoPet) => ({
  memberId: pet.petId,
  requestId: pet.petId,
  petId: pet.petId,
  dogName: pet.name,
  guardianName: pet.guardianName,
  guardianPhoneNumber: GUARDIAN_PHONE,
  profileImageUrl: pet.attendanceProfileImage ?? null,
  gender: pet.gender,
  breed: pet.breed,
  ticket: pet.tickets[0] ? toTicketSummary(pet.tickets[0]) : null,
});

const matchesKeyword = (pet: DemoPet, keyword: string | null) =>
  !keyword || pet.name.includes(keyword) || pet.breed.includes(keyword);

const toCandidate = (pet: DemoPet) => ({
  petId: pet.petId,
  name: pet.name,
  breed: pet.breed,
  gender: pet.gender,
  weight: pet.weight,
  birthYear: pet.birthYear,
  profileImage: pet.attendanceProfileImage ?? null,
  reservationId: pet.petId,
  reservedTime: pet.attendance!.reservedTime,
  requestMemo: pet.attendance!.requestMemo,
  firstAttendance: pet.attendance!.isFirstAttendance,
  status: pet.attendance!.status,
  checkInAt: pet.attendance!.checkInAt,
  checkOutAt: pet.attendance!.checkOutAt,
});

/** 처리 버튼 하나가 바꾸는 상태 */
const ATTENDANCE_ACTIONS: Record<string, CheckinoutStatus> = {
  'check-in': 'CHECKED_IN',
  'check-out': 'CHECKED_OUT',
  'cancel-check-in': 'NOT_CHECKED_IN',
  'cancel-check-out': 'CHECKED_IN',
  absent: 'ABSENT',
  'cancel-absent': 'NOT_CHECKED_IN',
};

/** 알림장 작성 화면에 미리 채워 두는 예시 */
const createSampleRecord = (petName: string): NonNullable<DemoPet['record']> => ({
  condition: 'ENERGETIC',
  snack: SAMPLE_SNACK,
  poop: 'HEALTHY',
  poopMemo: '',
  note: `오늘 ${petName}는 아침부터 친구들과 공놀이를 하며 신나게 뛰어놀았어요. 점심 먹고 낮잠을 푹 잔 뒤 오후 산책도 씩씩하게 다녀왔어요.`,
  status: 'DRAFT',
});

const toRecord = (pet: DemoPet) => ({
  id: pet.petId,
  petId: pet.petId,
  date: getKstDateKey(new Date()),
  checkInAt: pet.attendance?.checkInAt ?? null,
  checkOutAt: pet.attendance?.checkOutAt ?? null,
  guardianReadAt: null,
  ...pet.record,
});

const saveRecord = ({ db, body }: DemoContext, status: 'DRAFT' | 'SENT') => {
  const pet = findPet(db, String(body.petId));
  if (!pet) return undefined;

  pet.record = { ...createSampleRecord(pet.name), ...(body as Partial<NonNullable<DemoPet['record']>>), status };
  if (status === 'SENT') completeDemoTask(db, 'notice');

  return toRecord(pet);
};

const toNewsItem = (news: DemoNews) => ({
  id: news.id,
  title: news.title,
  body: news.body,
  notice: news.isNotice,
  createdAt: news.createdAt,
  modifiedAt: null,
  author: { id: 1, name: DEMO_SCHOOL_NAME, profileImage: null },
  images: news.images.map((image, index) => ({
    imageId: news.id * 100 + index,
    imageUrl: image.url,
    originalFilename: image.originalFilename,
    displayOrder: index,
  })),
  readSummary: { readCount: news.readCount, totalGuardianCount: TOTAL_GUARDIAN_COUNT },
});

/** 공지를 맨 위에 두고, 나머지는 저장된 순서(최신순)를 지킨다. */
const pinNotice = (news: DemoNews[]) =>
  [...news].sort((first, second) => Number(second.isNotice) - Number(first.isNotice));

const toNewsPage = (news: DemoNews[]) => ({
  items: pinNotice(news).map(toNewsItem),
  nextCursor: null,
  hasNext: false,
});

const createNews = ({ db, body }: DemoContext) => {
  const images = (body.images ?? []) as { tempKey?: string; originalFilename: string }[];
  const id = ++db.sequence;

  // 공지는 하나뿐이라, 새 공지를 올리면 이전 공지는 풀린다.
  if (body.notice === true) db.news.forEach((news) => (news.isNotice = false));

  db.news.unshift({
    id,
    title: String(body.title ?? ''),
    body: String(body.body ?? ''),
    isNotice: body.notice === true,
    createdAt: new Date().toISOString(),
    images: images.map((image) => ({ url: image.tempKey ?? '', originalFilename: image.originalFilename })),
    readCount: 0,
  });
  completeDemoTask(db, 'news');

  return { id };
};

const chargeTicket = ({ db, params, body }: DemoContext) => {
  const pet = findPet(db, params[0]);
  if (!pet) return undefined;

  const startDate = String(body.startDate);
  const chargeCount = Number(body.chargeCount);
  const ticket: DemoTicket = {
    ticketId: ++db.sequence,
    name: String(body.name),
    status: pet.tickets.some((item) => item.status === 'IN_USE') ? 'SCHEDULED' : 'IN_USE',
    remainingCount: chargeCount,
    chargeCount,
    startDate,
    chargedOn: getKstDateKey(new Date()),
    expiresOn:
      typeof body.validityValue === 'number'
        ? getExpiryDateKey(startDate, body.validityValue, body.validityUnit === 'DAY' ? 'DAY' : 'MONTH')
        : null,
  };

  // 사용 중인 이용권 바로 아래에 보여 준다.
  pet.tickets.splice(1, 0, ticket);
  db.chargedTicketId = ticket.ticketId;
  completeDemoTask(db, 'charge');

  return { ticketId: ticket.ticketId };
};

const findTicket = (db: DemoDb, petId: string | undefined, ticketId: string | undefined) =>
  findPet(db, petId)?.tickets.find((ticket) => String(ticket.ticketId) === ticketId);

const toTicketDetail = ({ db, params }: DemoContext) => {
  const ticket = findTicket(db, params[0], params[1]);
  if (!ticket) return undefined;

  return {
    ...toTicketSummary(ticket),
    hold: null,
    holdButton: ticket.expiresOn ? { type: 'HOLD' } : { type: 'DISABLED', disabledReason: 'NO_EXPIRY' },
  };
};

/** 쓴 횟수만큼의 사용 이력과 충전 이력 */
const toTicketHistory = ({ db, params }: DemoContext) => {
  const ticket = findTicket(db, params[0], params[1]);
  if (!ticket) return undefined;

  const usedCount = ticket.chargeCount - ticket.remainingCount;
  const today = getKstDateKey(new Date());
  const uses = Array.from({ length: Math.min(usedCount, 10) }, (_, index) => {
    const date = addDays(today, -1 - index * 3);

    return {
      historyId: index + 1,
      type: 'USE',
      occurredOn: date,
      reservedForDate: date,
      remainingAfter: usedCount - index,
    };
  });

  return { items: [...uses, { historyId: 100, type: 'CHARGE', occurredOn: ticket.chargedOn }] };
};

const getHome = ({ db }: DemoContext) => {
  const attending = attendingPets(db);
  const arrived = attending.filter((pet) => ['CHECKED_IN', 'CHECKED_OUT'].includes(pet.attendance!.status));
  const late = attending.filter((pet) => pet.attendance!.status === 'NOT_CHECKED_IN').slice(0, 2);
  const pendingCount = pendingPets(db).length;

  return {
    school: { schoolId: DEMO_SCHOOL_ID, name: DEMO_SCHOOL_NAME },
    operationStatus: {
      date: getKstDateKey(new Date()),
      currentlyInCount: countByStatus(attending, 'CHECKED_IN'),
      checkedInCount: arrived.length,
      absentCount: countByStatus(attending, 'ABSENT'),
      checkedOutCount: countByStatus(attending, 'CHECKED_OUT'),
      sentAttendanceRecordCount: arrived.filter(isSent).length,
      unsentAttendanceRecordCount: arrived.filter((pet) => !isSent(pet)).length,
    },
    pendingApprovals: {
      count: pendingCount,
      latestId: pendingCount > 0 ? 1 : null,
      bannerVisible: pendingCount > 0 && !db.isPendingBannerDismissed,
    },
    notCheckedInPets: {
      count: late.length,
      items: late.map((pet) => ({
        reservationId: pet.petId,
        petId: pet.petId,
        name: pet.name,
        profileImage: null,
        reservedTime: pet.attendance!.reservedTime,
      })),
    },
  };
};

const getToday = ({ db, searchParams }: DemoContext) => {
  const filter = searchParams.get('filter');
  const pets = attendingPets(db).filter((pet) => ['CHECKED_IN', 'CHECKED_OUT'].includes(pet.attendance!.status));
  const matched = pets.filter((pet) => {
    if (filter === 'CURRENTLY_IN') return pet.attendance!.status === 'CHECKED_IN';
    if (filter === 'UNSENT_RECORD') return !isSent(pet);
    if (filter === 'ABSENT') return false;
    return true;
  });

  return {
    totalCount: matched.length,
    counts: {
      all: pets.length,
      currentlyIn: countByStatus(pets, 'CHECKED_IN'),
      unsentRecord: pets.filter((pet) => !isSent(pet)).length,
      absent: 0,
    },
    items: matched.map((pet) => ({
      ...toCandidate(pet),
      disconnected: false,
      attendanceRecordSent: isSent(pet),
      attendanceRecordId: isSent(pet) ? pet.petId : null,
    })),
  };
};

const ROUTES: DemoRoute[] = [
  [
    'GET',
    /^owner\/role$/,
    () => ({
      isOwner: true,
      kindergartenType: 'MANUAL',
      schoolId: DEMO_SCHOOL_ID,
      kindergartenId: DEMO_SCHOOL_ID,
      placeId: null,
      kindergartenName: DEMO_SCHOOL_NAME,
      kindergartenAddress: ADDRESS,
      representativeName: DEMO_OWNER_NAME,
      representativePhoneNumber: GUARDIAN_PHONE,
    }),
  ],
  [
    'GET',
    /^owner\/mypage\/summary$/,
    () => ({
      ownerId: 'demo',
      ownerName: DEMO_OWNER_NAME,
      ownerProfileImageUrl: null,
      isOwner: true,
      loginProvider: 'KAKAO',
      loginEmail: '',
      kindergartenId: DEMO_SCHOOL_ID,
      kindergartenName: DEMO_SCHOOL_NAME,
      kindergartenAddress: ADDRESS,
      kindergartenRepresentativeImageUrl: null,
      canSwitchToGuardian: false,
      canReleaseOperationPermission: false,
    }),
  ],
  [
    'GET',
    /^owner\/mypage\/profile$/,
    () => ({
      representativeName: DEMO_OWNER_NAME,
      representativePhoneNumber: GUARDIAN_PHONE,
      loginEmail: '',
      profileImageUrl: null,
    }),
  ],
  ['GET', /^owner\/home$/, getHome],
  [
    'POST',
    /^owner\/home\/pending-approvals\/dismiss$/,
    ({ db }) => {
      db.isPendingBannerDismissed = true;
      return null;
    },
  ],
  [
    'GET',
    /^owner\/school\/profile$/,
    () => ({
      schoolId: DEMO_SCHOOL_ID,
      kindergartenPlaceId: null,
      schoolProfileId: 1,
      thumbnailS3Key: null,
      profileImages: [],
      name: DEMO_SCHOOL_NAME,
      address: ADDRESS,
      addressDetail: null,
      phoneNumber: GUARDIAN_PHONE,
      weekdayOpenTime: '09:00',
      weekdayCloseTime: '19:00',
      weekendOpenTime: '10:00',
      weekendCloseTime: '17:00',
      closedDays: [],
      homepageUrl: null,
      instagramUrl: null,
      youtubeUrl: null,
      dogBreeds: [],
      dogServices: [],
      dogSafetyFacilities: [],
      visitorAmenities: [],
      pricingTypes: ['COUNT_TICKET'],
      priceImages: [],
      lastUpdatedAt: null,
    }),
  ],
  [
    'GET',
    /^owner\/school\/reservation-setting$/,
    () => ({
      weekdayStartTime: '09:00',
      weekdayEndTime: '19:00',
      weekendStartTime: '10:00',
      weekendEndTime: '17:00',
      dailyCapacity: DAILY_CAPACITY,
      operatingInfo: {
        weekdayOpenTime: '09:00',
        weekdayCloseTime: '19:00',
        weekendOpenTime: '10:00',
        weekendCloseTime: '17:00',
        closedDays: [],
      },
    }),
  ],
  [
    'GET',
    /^owner\/school\/ticket-templates$/,
    () => ({
      templates: [
        { id: 1, name: '30회권', chargeCount: 30, validityValue: 1, validityUnit: 'MONTH' },
        { id: 2, name: '20회권', chargeCount: 20, validityValue: 3, validityUnit: 'MONTH' },
        { id: 3, name: '자유 10회권', chargeCount: 10, validityValue: null, validityUnit: null },
      ],
    }),
  ],
  [
    'GET',
    /^owner\/members$/,
    ({ db, searchParams }) => {
      const members = approvedPets(db);
      const filter = searchParams.get('filter');

      return {
        members: filter ? [] : members.filter((pet) => matchesKeyword(pet, searchParams.get('keyword'))).map(toMember),
        totalStudentCount: members.length,
        counts: { all: members.length, expiring: 0, expired: 0 },
        pendingCount: pendingPets(db).length,
      };
    },
  ],
  [
    'GET',
    /^owner\/members\/pending$/,
    ({ db, searchParams }) => {
      const pets = pendingPets(db).filter((pet) => matchesKeyword(pet, searchParams.get('keyword')));
      if (searchParams.get('sort') === 'NAME')
        pets.sort((first, second) => first.name.localeCompare(second.name, 'ko'));

      return { pendingCount: pendingPets(db).length, requests: pets.map(toMember) };
    },
  ],
  [
    'POST',
    /^owner\/members\/(\d+)\/(approve|reject)$/,
    ({ db, params }) => {
      const pet = findPet(db, params[0]);
      if (!pet) return undefined;

      if (params[1] === 'approve') {
        pet.isApproved = true;
        db.approvedPetId = Number(params[0]);
        completeDemoTask(db, 'approval');
      } else {
        pet.isRejected = true;
      }

      return {};
    },
  ],
  [
    'GET',
    /^owner\/pets\/(\d+)$/,
    ({ db, params }) => {
      const pet = findPet(db, params[0]);
      if (!pet) return undefined;

      return {
        petId: pet.petId,
        name: pet.name,
        profileImage: null,
        gender: pet.gender,
        isNeutered: true,
        breed: pet.breed,
        weight: pet.weight,
        birthYear: pet.birthYear,
      };
    },
  ],
  [
    'GET',
    /^owner\/pets\/(\d+)\/guardian$/,
    ({ db, params }) => ({
      name: findPet(db, params[0])?.guardianName ?? '',
      gender: 'FEMALE',
      phoneNumber: GUARDIAN_PHONE,
      emergencyPhoneNumber: '010-8765-4321',
      roadAddress: ADDRESS,
      addressDetail: '101호',
    }),
  ],
  [
    'GET',
    /^owner\/pets\/(\d+)\/connections$/,
    ({ params }) => ({
      connections: [
        {
          membershipId: params[0],
          connectedAt: `${addDays(getKstDateKey(new Date()), -190)}T09:00:00+09:00`,
          disconnectedAt: null,
          attendedDays: 24,
          current: true,
        },
      ],
    }),
  ],
  [
    'GET',
    /^owner\/pets\/(\d+)\/tickets$/,
    ({ db, params }) => {
      const tickets = findPet(db, params[0])?.tickets ?? [];
      const inUse = tickets.filter((ticket) => ticket.status === 'IN_USE').length;

      return {
        counts: { all: tickets.length, inUse, scheduled: tickets.length - inUse, holding: 0, expired: 0 },
        tickets: tickets.map(toTicketSummary),
      };
    },
  ],
  ['POST', /^owner\/pets\/(\d+)\/tickets$/, chargeTicket],
  ['GET', /^owner\/pets\/(\d+)\/tickets\/(\d+)$/, toTicketDetail],
  ['GET', /^owner\/pets\/(\d+)\/tickets\/(\d+)\/history$/, toTicketHistory],
  [
    'GET',
    /^attendance-checkinouts\/summary$/,
    ({ db }) => {
      const attending = attendingPets(db);

      return {
        date: getKstDateKey(new Date()),
        reservationSettingConfigured: true,
        dailyCapacity: DAILY_CAPACITY,
        reservedCount: attending.length,
        checkedInCount: countByStatus(attending, 'CHECKED_IN', 'CHECKED_OUT'),
        absentCount: countByStatus(attending, 'ABSENT'),
        checkedOutCount: countByStatus(attending, 'CHECKED_OUT'),
        notCheckedOutCount: countByStatus(attending, 'CHECKED_IN'),
      };
    },
  ],
  [
    'GET',
    /^attendance-checkinouts\/candidates$/,
    ({ db }) => {
      const attending = attendingPets(db);
      // 서버처럼 등원 전 원생을 위에 둔다.
      const items = [
        ...attending.filter((pet) => pet.attendance!.status === 'NOT_CHECKED_IN'),
        ...attending.filter((pet) => pet.attendance!.status !== 'NOT_CHECKED_IN'),
      ].map(toCandidate);

      return { totalCount: items.length, items };
    },
  ],
  ['GET', /^attendance-checkinouts\/today$/, getToday],
  [
    'POST',
    /^attendance-checkinouts\/(\d+)\/([a-z-]+)$/,
    ({ db, params }) => {
      const attendance = findPet(db, params[0])?.attendance;
      const nextStatus = ATTENDANCE_ACTIONS[params[1] ?? ''];
      if (!attendance || !nextStatus) return undefined;

      const nowIso = new Date().toISOString();
      attendance.status = nextStatus;
      if (nextStatus === 'CHECKED_IN') attendance.checkInAt ??= nowIso;
      if (nextStatus === 'NOT_CHECKED_IN' || nextStatus === 'ABSENT') attendance.checkInAt = null;
      attendance.checkOutAt = nextStatus === 'CHECKED_OUT' ? nowIso : null;

      return null;
    },
  ],
  [
    'GET',
    /^attendance-records\/(\d+)$/,
    ({ db, params, searchParams }) => {
      const pet = findPet(db, params[0]);
      const today = getKstDateKey(new Date());
      if (!pet || (searchParams.get('date') ?? today) !== today) return null;

      if (!pet.record) pet.record = createSampleRecord(pet.name);

      return toRecord(pet);
    },
  ],
  [
    'GET',
    /^attendance-records\/(\d+)\/dates$/,
    ({ db, params }) => {
      const pet = findPet(db, params[0]);
      const dates = pet && isSent(pet) ? [getKstDateKey(new Date()).split('-').map(Number)] : [];

      return { dates };
    },
  ],
  ['POST', /^attendance-records$/, (context) => saveRecord(context, 'DRAFT')],
  ['POST', /^attendance-records\/send$/, (context) => saveRecord(context, 'SENT')],
  ['GET', /^attendance-record-note-templates$/, () => []],
  // 예시 알림장의 간식이 저장된 간식이어야, 직접 입력칸이 겹쳐 나오지 않는다.
  ['GET', /^owner\/attendance-snacks$/, () => ({ snacks: [{ id: 1, name: SAMPLE_SNACK }] })],
  [
    'GET',
    /^owner\/attendance-records\/(\d+)\/comments$/,
    ({ db, params }) => ({
      comments: db.comments
        .filter((comment) => String(comment.petId) === params[0])
        .map((comment) => ({ ...comment, deletable: comment.authorType === 'OWNER' })),
      writable: true,
    }),
  ],
  [
    'POST',
    /^owner\/attendance-records\/(\d+)\/comments$/,
    ({ db, params, body }) => {
      db.comments.push({
        id: ++db.sequence,
        petId: Number(params[0]),
        parentId: typeof body.parentId === 'number' ? body.parentId : null,
        authorType: 'OWNER',
        authorName: DEMO_SCHOOL_NAME,
        content: String(body.content ?? ''),
        createdAt: new Date().toISOString(),
      });

      return null;
    },
  ],
  [
    'DELETE',
    /^owner\/attendance-records\/(\d+)\/comments\/(\d+)$/,
    ({ db, params }) => {
      db.comments = db.comments.filter((comment) => String(comment.id) !== params[1]);
      return null;
    },
  ],
  ['GET', /^schools\/\d+\/news$/, ({ db }) => toNewsPage(db.news)],
  ['GET', /^schools\/\d+\/news\/preview$/, ({ db }) => toNewsPage(pinNotice(db.news).slice(0, 3))],
  [
    'GET',
    /^schools\/\d+\/news\/search$/,
    ({ db, searchParams }) => {
      const keyword = searchParams.get('keyword') ?? '';

      return toNewsPage(db.news.filter((news) => news.title.includes(keyword) || news.body.includes(keyword)));
    },
  ],
  ['POST', /^schools\/\d+\/news$/, createNews],
  // 소식 임시저장은 저장하지 않고 성공으로만 응답한다.
  ['GET', /^schools\/\d+\/news(\/\d+)?\/draft$/, () => null],
  ['PUT', /^schools\/\d+\/news(\/\d+)?\/draft$/, () => null],
  ['DELETE', /^schools\/\d+\/news(\/\d+)?\/draft$/, () => null],
  [
    'GET',
    /^schools\/\d+\/news\/(\d+)$/,
    ({ db, params }) => {
      const news = db.news.find((item) => String(item.id) === params[0]);

      return news ? toNewsItem(news) : undefined;
    },
  ],
  [
    'GET',
    /^schools\/\d+\/news\/(\d+)\/readers$/,
    ({ db, params }) => ({
      totalGuardianCount: TOTAL_GUARDIAN_COUNT,
      readCount: db.news.find((item) => String(item.id) === params[0])?.readCount ?? 0,
      readers: [],
    }),
  ],
  ['POST', /^schools\/\d+\/news\/\d+\/reminders$/, () => null],
  ['GET', /^notifications$/, () => ({ notifications: [], nextCursor: null, hasNext: false, hasUnread: false })],
];

/** 요청 본문(JSON)을 읽는다. 본문이 없으면 빈 객체 */
const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  try {
    return await request.clone().json();
  } catch {
    return {};
  }
};

/** 체험 중 요청에 응답한다. `null`이면 진짜 서버로 보낸다. */
async function handleDemoRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname.split(API_PREFIX)[1];
  if (!path) return null;

  const { method } = request;
  const isWrite = method !== 'GET';
  const body = isWrite ? await readBody(request) : {};
  const db = readDemoDb();

  for (const [routeMethod, pattern, resolve] of ROUTES) {
    const match = routeMethod === method && db ? pattern.exec(path) : null;
    if (!match || !db) continue;

    const before = JSON.stringify(db);
    const data = resolve({ db, params: match.slice(1), searchParams: url.searchParams, body });
    if (JSON.stringify(db) !== before) writeDemoDb(db);

    return data === undefined ? toJsonResponse(404, 'NOT_FOUND', null) : toJsonResponse(200, 'OK', data);
  }

  if (isWrite && !PASS_THROUGH_WRITE_PATHS.test(path)) {
    showDemoBlockedToast();
    return toJsonResponse(403, 'DEMO_BLOCKED', null);
  }

  return OWNER_PATHS.test(path) ? toJsonResponse(404, 'NOT_FOUND', null) : null;
}

export { handleDemoRequest };
