/**
 * 체험 모드의 가상 유치원 '똑독 강남점' 처음 데이터.
 * 화면에만 보이고 서버에는 저장되지 않는다.
 */
import { addDays, getKstDateKey } from '../lib/demoDate';
import type { DemoDb, DemoNews, DemoPet, DemoTicket } from '../model/demoTypes';
import type { CheckinoutStatus } from '@entities/owner-attendance-checkinout';

const DEMO_SCHOOL_ID = 900001;
const DEMO_SCHOOL_NAME = '똑독 강남점';
const DEMO_OWNER_NAME = '김똑독';
/** 진짜 원생 번호와 겹치지 않는 시작 번호. 알림장 임시저장 키가 원생 번호를 쓴다. */
const DEMO_PET_ID_BASE = 9_000_000;
const PLAYING_PET_ID_BASE = DEMO_PET_ID_BASE + 201;

/** 원생 프로필에 보이는 이용권 두 장 */
const createTickets = (petId: number, today: string): DemoTicket[] => [
  {
    ticketId: petId * 10 + 1,
    name: '30회권',
    status: 'IN_USE',
    remainingCount: 20,
    chargeCount: 30,
    startDate: addDays(today, -46),
    chargedOn: addDays(today, -48),
    expiresOn: addDays(today, 42),
  },
  {
    ticketId: petId * 10 + 2,
    name: '자유 10회권',
    status: 'SCHEDULED',
    remainingCount: 10,
    chargeCount: 10,
    startDate: addDays(today, 43),
    chargedOn: addDays(today, -10),
    expiresOn: null,
  },
];

type PetSeed = [name: string, guardianName: string, breed: string, weight: number, gender: DemoPet['gender']];

const ATTENDANCE_PROFILES = [
  { name: '설이', image: 'seol' },
  { name: '초코', image: 'choco' },
  { name: '호두', image: 'hodu' },
  { name: '홍시', image: 'hongsi' },
  { name: '뭉치', image: 'mungchi' },
  { name: '우유', image: 'uyu' },
] as const;

const getAttendanceProfileImage = (petId: number, name: string) => {
  const profile =
    ATTENDANCE_PROFILES.find((item) => item.name === name) ??
    ATTENDANCE_PROFILES[(petId - DEMO_PET_ID_BASE) % ATTENDANCE_PROFILES.length] ??
    ATTENDANCE_PROFILES[0];
  return `/images/owner-tour/dog-${profile.image}.png`;
};

const addAttendanceProfile = (pet: DemoPet): DemoPet => {
  if (pet.attendanceProfileImage) return pet;

  const name = ATTENDANCE_PROFILES[pet.petId - PLAYING_PET_ID_BASE]?.name ?? pet.name;
  return { ...pet, name, attendanceProfileImage: getAttendanceProfileImage(pet.petId, name) };
};

/** 원생 한 마리를 만든다. */
const createPet = (petId: number, seed: PetSeed, today: string, extra: Partial<DemoPet> = {}): DemoPet => {
  const [name, guardianName, breed, weight, gender] = seed;

  return addAttendanceProfile({
    petId,
    name,
    guardianName,
    breed,
    weight,
    gender,
    birthYear: Number(today.slice(0, 4)) - 3,
    isApproved: true,
    isRejected: false,
    tickets: createTickets(petId, today),
    attendance: null,
    record: null,
    ...extra,
  });
};

/** 오늘 등원 예약 하나를 만든다. */
const createAttendance = (
  status: CheckinoutStatus,
  reservedTime: string,
  extra: Partial<NonNullable<DemoPet['attendance']>> = {}
): NonNullable<DemoPet['attendance']> => {
  const nowIso = new Date().toISOString();

  return {
    status,
    reservedTime,
    requestMemo: null,
    isFirstAttendance: false,
    checkInAt: status === 'CHECKED_IN' || status === 'CHECKED_OUT' ? nowIso : null,
    checkOutAt: status === 'CHECKED_OUT' ? nowIso : null,
    ...extra,
  };
};

const PLAYING_NAMES = [
  '밤이',
  '초코',
  '호두',
  '홍시',
  '뭉치',
  '우유',
  '복실',
  '사랑',
];

const PENDING_SEEDS: PetSeed[] = [
  ['초코', '김유나', '말티즈', 8, 'MALE'],
  ['호두', '박성재', '푸들', 6, 'MALE'],
  ['홍시', '홍지희', '시바견', 10, 'FEMALE'],
  ['뭉치', '윤영민', '웰시코기', 12, 'MALE'],
  ['우유', '이원주', '비숑', 5, 'FEMALE'],
  ['라떼', '강서연', '말티즈', 7, 'FEMALE'],
  ['모카', '송지우', '푸들', 5, 'MALE'],
  ['쿠키', '한도윤', '시바견', 9, 'MALE'],
  ['하루', '문서아', '비숑', 6, 'FEMALE'],
  ['감자', '오예준', '웰시코기', 11, 'MALE'],
];

/** 처음 보이는 유치원 소식 */
const createNews = (today: string): DemoNews[] => [
  {
    id: 2,
    title: '12월 크리스마스 파티 안내 🎄',
    body: '보호자님들 안녕하세요! 12월 24일(목) 오후 2시에 유치원 크리스마스 파티를 진행해요. 산타 옷이나 빨간 소품을 챙겨 보내주시면 예쁜 단체 사진을 남겨드릴게요. 간식은 유치원에서 준비하니 따로 보내지 않으셔도 돼요.',
    isNotice: true,
    createdAt: `${addDays(today, -1)}T11:57:00+09:00`,
    images: [],
    readCount: 12,
  },
  {
    id: 1,
    title: '[준비물 안내] 개인 물품을 확인해주세요.',
    body: '안녕하세요 똑독유치원입니다! 원활한 유치원 생활을 위해 아이들의 개인 물품을 점검하고자 합니다. 여분의 배변패드와 개인 간식 등 필요한 물품을 확인해주세요.',
    isNotice: false,
    createdAt: `${addDays(today, -7)}T09:00:00+09:00`,
    images: [],
    readCount: 20,
  },
];

/** 체험을 시작할 때의 데이터 */
function createDemoDb(userId: string): DemoDb {
  const today = getKstDateKey(new Date());

  const firstPet = createPet(DEMO_PET_ID_BASE + 101, ['설이', '김민지', '사모예드', 40, 'FEMALE'], today, {
    attendance: createAttendance('CHECKED_IN', '08:30'),
  });
  const playing = PLAYING_NAMES.map((name, index) =>
    createPet(PLAYING_PET_ID_BASE + index, [name, '이보호', '말티즈', 8, 'MALE'], today, {
      attendance: createAttendance('CHECKED_IN', `09:${30 + index}`),
      attendanceProfileImage: getAttendanceProfileImage(PLAYING_PET_ID_BASE + index, name),
    })
  );
  const left = createPet(DEMO_PET_ID_BASE + 302, ['고구마', '정보호', '포메라니안', 4, 'FEMALE'], today, {
    attendance: createAttendance('CHECKED_OUT', '09:40'),
    record: {
      condition: 'USUAL',
      snack: '고구마 말랭이',
      poop: 'HEALTHY',
      poopMemo: '',
      note: '친구들과 사이좋게 놀았어요.',
      status: 'SENT',
    },
  });
  const pending = PENDING_SEEDS.map((seed, index) =>
    createPet(DEMO_PET_ID_BASE + 401 + index, seed, today, { isApproved: false })
  );

  return {
    userId,
    pets: [firstPet, ...playing, left, ...pending],
    news: createNews(today),
    comments: [
      {
        id: 1,
        petId: DEMO_PET_ID_BASE + 101,
        parentId: null,
        authorType: 'GUARDIAN',
        authorName: '김민지 보호자',
        content: '오늘도 감사합니다! 집에서는 간식을 조금 줄여볼게요. 피곤해 보이면 일찍 재울게요.',
        createdAt: `${today}T18:15:00+09:00`,
      },
      {
        id: 2,
        petId: DEMO_PET_ID_BASE + 101,
        parentId: null,
        authorType: 'OWNER',
        authorName: DEMO_SCHOOL_NAME,
        content: '네 보호자님! 내일도 간식 양 조절해서 챙길게요. 편히 쉬게 해 주세요.',
        createdAt: `${today}T18:20:00+09:00`,
      },
    ],
    isPendingBannerDismissed: false,
    tasks: { notice: 'todo', approval: 'todo', charge: 'todo', news: 'todo' },
    isChipTipDismissed: false,
    dismissedTourKeys: [],
    sequence: DEMO_PET_ID_BASE * 100,
    chargedTicketId: null,
    approvedPetId: null,
    openGuide: null,
  };
}

export { addAttendanceProfile, createDemoDb, DEMO_OWNER_NAME, DEMO_SCHOOL_ID, DEMO_SCHOOL_NAME };
