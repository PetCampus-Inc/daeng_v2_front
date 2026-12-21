// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NotificationInboxItem } from '@views/notification-inbox-page/config/notificationInboxTypes';
import { useNotificationInboxDeepLink } from '@views/notification-inbox-page/model/useNotificationInboxDeepLink';

const push = vi.fn();

vi.mock('@shared/lib/bridge', () => ({
  useStackNavigation: () => ({ push }),
  useTabNavigation: () => ({ navigateToTab: vi.fn() }),
}));
vi.mock('@views/guardian-kindergarten-page/model/useGuardianSelectedPet', () => ({
  useGuardianSelectedPet: () => ({ pets: [], isPetsReady: false, isPetsError: false }),
}));
vi.mock('@views/guardian-kindergarten-page/model/useGuardianSelectedPetStore', () => ({
  useGuardianSelectedPetStore: () => vi.fn(),
}));
vi.mock('@features/role-conversion', () => ({
  useMypageRoleViewStore: { getState: () => ({ setPrefersGuardianView: vi.fn() }) },
}));
vi.mock('@shared/ui/toast', () => ({ toast: vi.fn() }));

const createItem = (type: string, payload?: Record<string, unknown>): NotificationInboxItem => ({
  id: '1',
  type,
  title: '',
  body: '',
  kindergartenName: '',
  petName: '',
  sentAt: '2026-11-09T00:00:00Z',
  isRead: false,
  payload,
});

describe('승인 대기 진입점을 신청 탭으로 변경', () => {
  beforeEach(() => push.mockClear());

  it('프로필 사진 내림 알림은 해당 강아지의 프로필 편집 화면을 연다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification(createItem('PET_PHOTO_REMOVED_BY_OPERATOR', { petId: 4 }));

    expect(push).toHaveBeenCalledWith({
      pathname: '/mypage/pet-edit',
      query: { petId: '4' },
    });
  });

  it('프로필 사진 내림 알림에 유효한 강아지 ID가 없으면 이동하지 않는다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification(createItem('PET_PHOTO_REMOVED_BY_OPERATOR'));

    expect(push).not.toHaveBeenCalled();
  });

  it('보호자 연결 신청·신청 취소 알림을 누르면 구성원 화면의 `신청` 탭이 열린다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    for (const type of ['GUARDIAN_APPLICATION_REQUESTED', 'GUARDIAN_APPLICATION_CANCELLED']) {
      push.mockClear();
      result.current.openNotification(createItem(type));

      expect(push).toHaveBeenCalledWith({
        pathname: '/owner/members',
        query: { tab: 'pending' },
      });
    }
  });

  it('등원 리마인드는 예약 상세를 연다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification(createItem('RESERVATION_REMINDER', { petId: 3, reservationId: 9 }));

    expect(push).toHaveBeenCalledWith({
      pathname: '/reservation/detail',
      query: { dogId: '3', reservationId: '9' },
    });
  });

  it('이용권 소진은 이용권 상세를 연다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification(createItem('PET_TICKET_EXHAUSTED', { petId: 4, ticketId: 8 }));

    expect(push).toHaveBeenCalledWith({
      pathname: '/reservation/tickets/8',
      query: { dogId: '4' },
    });
  });

  it('원장 연결 해제는 연결 이력을 연다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification(createItem('SCHOOL_MEMBERSHIP_DISCONNECTED', { petId: 2 }));

    expect(push).toHaveBeenCalledWith({ pathname: '/kindergarten/connection-history' });
  });

  it('유치원 소식 알림에서 상세 헤더에 쓸 유치원명을 전달한다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    result.current.openNotification({
      ...createItem('KINDERGARTEN_NEWS_CREATED', { schoolId: 2, newsId: 9 }),
      kindergartenName: '똑독 유치원',
    });

    expect(push).toHaveBeenCalledWith({
      pathname: '/kindergarten/news/9',
      query: { source: 'inbox', schoolId: '2', kindergartenName: '똑독 유치원' },
    });
  });

  it('문의 답변은 보호자·원장 알림함 모두 해당 문의 상세를 연다', () => {
    const { result } = renderHook(() => useNotificationInboxDeepLink());

    for (const audience of ['GUARDIAN', 'OWNER']) {
      push.mockClear();
      result.current.openNotification({ ...createItem('INQUIRY_REPLIED', { inquiryId: 7 }), audience });

      expect(push).toHaveBeenCalledWith({ pathname: '/mypage/inquiry/7' });
    }
  });
});
