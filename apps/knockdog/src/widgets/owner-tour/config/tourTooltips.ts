/**
 * 화면별 '다음에 누를 것'. 주황 그림자를 두르고, 안내 문구가 있으면 말풍선도 띄운다.
 * 배열에서 화면에 보이는 첫 대상 하나만 띄운다.
 */
import type { DemoDb } from '../model/demoTypes';
import type { Placement } from '@floating-ui/react';

interface TourTooltipStep {
  key: string;
  selector: string;
  /** 있으면 `selector` 중 글자가 같은 요소를 고른다. */
  text?: string;
  /** 없으면 말풍선 없이 주황 그림자만 두른다. */
  message?: string;
  placement: Placement;
  fadeWhenTailLeaves?: boolean;
  /** 배경이 없는 글자 버튼은 상자 대신 글자에 그림자를 준다. */
  isTextGlow?: boolean;
  /** 앱에서는 웹 하단 탭이 없어, 화면 아래의 이 위치(0~1, 탭 중앙)를 대신 가리킨다. */
  nativeTabPosition?: number;
}

/** 등원했지만 알림장을 아직 안 보낸 원생 수 */
const countUnsentRecords = (db: DemoDb) =>
  db.pets.filter(
    (pet) =>
      pet.isApproved &&
      (pet.attendance?.status === 'CHECKED_IN' || pet.attendance?.status === 'CHECKED_OUT') &&
      pet.record?.status !== 'SENT'
  ).length;

/** 홈에서는 아직 안 해 본 일 중 순서가 가장 앞인 것 하나를 안내한다. */
function getHomeSteps(db: DemoDb): TourTooltipStep[] {
  const { tasks } = db;

  if (tasks.notice === 'todo') {
    return [
      {
        key: 'home-notice',
        selector: '[data-tour="home-notice"]',
        message: `오늘 쓸 알림장이 ${countUnsentRecords(db)}건 있네요! 눌러보세요.`,
        placement: 'top-start',
      },
    ];
  }

  if (tasks.approval === 'todo') {
    return [
      {
        key: 'home-members',
        selector: '[data-testid="bottom-nav-owner-members"]',
        message: '강아지가 연결 승인을 기다리고 있어요!',
        placement: 'top-end',
        nativeTabPosition: 0.7,
      },
    ];
  }

  if (tasks.charge !== 'todo' && tasks.news === 'todo') {
    return [
      {
        key: 'home-news',
        selector: '[data-tour="home-news"]',
        message: '유치원 소식을 등록해보세요.',
        placement: 'top-end',
      },
    ];
  }

  return [];
}

/** 지금 화면에서 띄울 수 있는 말풍선 후보 */
function getTooltipSteps(pathname: string, db: DemoDb): TourTooltipStep[] {
  const { tasks } = db;

  if (pathname === '/owner') return getHomeSteps(db);

  if (pathname === '/owner/daily' && tasks.notice === 'todo') {
    return [
      {
        key: 'write-record',
        fadeWhenTailLeaves: true,
        selector: '[data-tour="write-record"]',
        message: '강아지의 알림장을 작성해볼까요?',
        placement: 'top-start',
      },
    ];
  }

  if (/^\/owner\/daily\/notice\/[^/]+$/.test(pathname) && tasks.notice === 'todo') {
    return [
      {
        key: 'send-notice',
        selector: '[data-tour="send-notice"]',
        message: '이대로 알림장을 보내볼까요?',
        placement: 'top-end',
      },
    ];
  }

  if (pathname === '/owner/members') {
    if (tasks.approval === 'todo') {
      return [
        {
          key: 'approve',
          fadeWhenTailLeaves: true,
          selector: '[data-testid="owner-members-approve-button"]',
          message: '강아지의 연결 신청을 승인해주세요.',
          placement: 'top-end',
        },
      ];
    }

    return tasks.charge === 'todo'
      ? [
          {
            key: 'approved-charge',
            selector: '[role="alertdialog"] button',
            text: '이용권 충전하기',
            message: '강아지의 이용권을 충전해볼까요?',
            placement: 'bottom',
          },
        ]
      : [];
  }

  if (/^\/owner\/members\/\d+$/.test(pathname)) {
    if (tasks.charge === 'todo') {
      return [
        {
          key: 'charge-button',
          fadeWhenTailLeaves: true,
          selector: '[data-tour="charge-button"]',
          message: '강아지의 이용권을 충전해볼까요?',
          placement: 'top-end',
          isTextGlow: true,
        },
      ];
    }

    return db.chargedTicketId
      ? [
          {
            key: 'charged-ticket',
            fadeWhenTailLeaves: true,
            selector: `[data-tour-ticket="${db.chargedTicketId}"]`,
            message: '이용권의 사용 내역을 볼 수 있어요.',
            placement: 'top-end',
          },
        ]
      : [];
  }

  if (/^\/owner\/members\/\d+\/ticket-charge$/.test(pathname) && tasks.charge === 'todo') {
    return [{ key: 'submit-charge', selector: '[data-tour="submit-charge"]', placement: 'top' }];
  }

  if (pathname === '/owner/news/write' && tasks.news === 'todo') {
    return [{ key: 'submit-news', selector: '[data-tour="submit-news"]', placement: 'top' }];
  }

  if (pathname === '/owner/news' && tasks.news === 'todo') {
    return [
      {
        key: 'news-write',
        selector: '[data-tour="news-write"]',
        message: '유치원 소식을 등록해볼까요?',
        placement: 'top-end',
      },
    ];
  }

  return [];
}

export { getTooltipSteps };
export type { TourTooltipStep };
