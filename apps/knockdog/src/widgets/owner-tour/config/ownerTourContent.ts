/** 원장 둘러보기 문구 (Figma 143:52760) */
const ownerTourContent = {
  banner: {
    title: '유치원 원장님이세요?',
    description: '똑독으로 어떻게 관리하는지 먼저 둘러보세요!',
  },
  cards: [
    { title: '일과 관리하기', image: '/images/owner-tour/card-daily.png', className: 'top-[-21px] left-0 w-[204px]' },
    { title: '원생 관리하기', image: '/images/owner-tour/card-pet.png', className: 'top-[-22px] left-0 w-[204px]' },
    { title: '소식 올리기', image: '/images/owner-tour/card-news.png', className: 'top-[-20px] left-[-4px] w-[210px]' },
  ],
  guide: {
    firstTitle: '원장님의 유치원 운영 과정을 체험해 보세요',
    firstDescription:
      '가상의 데이터로 채워진 화면들을 둘러보며,\n똑독 앱에서 유치원을 운영하는 방법을 알아갈 수 있어요.',
    secondTitle: '체험을 종료하려면 화면 위를 탭하세요',
    secondDescription: '언제든 체험을 종료할 수 있어요.',
    next: '다음',
    start: '둘러보기 시작',
    skip: '건너뛰고 바로 원장 프로필 만들기',
    close: '닫기',
  },
  chip: {
    label: '원장 모드 체험 중',
    end: '체험 끝내기',
    tooltip: '체험을 종료하려면 여길 눌러주세요.',
  },
  endDialog: {
    title: '체험을 종료하시겠어요?',
    getDescription: (remainingCount: number) => `아직 써보지 않은 기능이 ${remainingCount}개 남았어요.`,
    cancel: '취소',
    confirm: '종료하기',
  },
  taskToasts: {
    notice: {
      title: '알림장이 보호자에게 잘 도착했어요! (1/4)',
      description: '이제 새로운 원생 신청이 들어왔는지 확인해볼까요?',
      action: '다음',
    },
    approval: {
      title: '강아지를 유치원에 등록했어요! (2/4)',
      description: '다음은 강아지에게 이용권을 충전해볼까요?',
      action: '다음',
    },
    charge: {
      title: '이용권을 충전해봤어요! (3/4)',
      description: '이제 유치원 소식을 등록해볼까요?',
      action: '다음',
    },
    news: {
      title: '소식 등록까지 모든 기능을 써봤어요!',
      description: '이제 내 유치원을 등록하고 똑독을 시작해 보세요.',
      action: '체험 종료',
    },
  },
  endSheet: {
    title: '유치원을 관리하는 과정을 모두 둘러봤어요',
    description: '원장 프로필을 만들고 우리 유치원으로 바로 시작해보세요.',
    createProfile: '원장 프로필 만들기',
    end: '체험 종료',
  },
  abortSheet: {
    ownerName: '김똑독',
    ownerBadge: '원장',
    kindergartenName: '똑독 유치원',
    address: '서울 똑독구 똑독로 123길 37',
    title: '원장 프로필을 만들어볼까요?',
    description: '지금 바로 똑독에서 유치원 관리를 시작해보세요.',
    createProfile: '원장 프로필 만들기',
    close: '닫기',
  },
} as const;

export { ownerTourContent };
