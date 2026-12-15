// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { GuardianDiarySegmentProvider } from '@views/guardian-kindergarten-page/model/guardianDiarySegment';
import { formatDateKey, startOfDay } from '@shared/lib/calendar-date';

import { getNoticeReadKey, markNoticeRead } from '../lib/guardianNoticeRead';
import { GuardianKindergartenDisconnectedState } from './GuardianKindergartenDisconnectedState';
import { GuardianKindergartenAttendingState } from './GuardianKindergartenAttendingState';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/image', () => ({ default: () => null }));

vi.mock('@shared/lib/bridge', () => ({
  useStackNavigation: () => ({ push }),
}));

vi.mock('@views/guardian-album-page/model/useGuardianAlbumLastViewed', () => ({
  useLiveAlbumLastViewedAt: () => 0,
}));

vi.mock('@views/guardian-daily-notice-page/model/useGuardianDailyNoticeDayAlbum', () => ({
  useGuardianDailyNoticeDayAlbum: () => ({ photoCount: 0 }),
}));
vi.mock('@entities/guardian-album', () => ({ useGuardianAlbumMonthQuery: () => ({}) }));
vi.mock('@entities/guardian-home', () => ({
  useGuardianSchoolConnectionsQuery: () => ({ data: [] }),
  useGuardianSchoolRecordsQuery: ({ yearMonth }: { yearMonth: string }) => {
    const date = startOfDay(new Date());
    return {
      data: {
        days: formatDateKey(date).startsWith(yearMonth)
          ? [
              {
                date,
                dateKey: formatDateKey(date),
                checkInAt: date,
                membershipEvents: ['CONNECTED', 'DISCONNECTED'],
                dailyNotice: { body: '산책했어요' },
              },
            ]
          : [],
      },
    };
  },
}));
vi.mock('@entities/guardian-diary', () => ({
  useGuardianDiaryDateQuery: () => ({}),
  useGuardianDiaryMonthQuery: () => ({}),
}));
vi.mock('@entities/user', () => ({ useUserStore: () => 'user-1' }));

vi.mock('./GuardianAlbumPhotoStack', () => ({
  GuardianAlbumPhotoStack: () => <div>앨범</div>,
}));

vi.mock('./GuardianLinkedKindergartenCard', () => ({
  GuardianLinkedKindergartenCard: () => <div>유치원 카드</div>,
}));

const kindergarten = {
  id: 'school-1',
  placeId: 'place-1',
  name: '모모네 유치원',
  address: '서울특별시 강남구 논현로 123길 37',
  imageUrl: '',
};

function renderAttendingState() {
  return render(
    <GuardianDiarySegmentProvider dogName='가나디' schoolId='school-1'>
      <GuardianKindergartenAttendingState
        kindergarten={kindergarten}
        hasDailyNotice
        albumPhotos={['https://example.com/dog.jpg']}
      />
    </GuardianDiarySegmentProvider>
  );
}

describe('GuardianKindergartenAttendingState', () => {
  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    window.localStorage.clear();
    push.mockReset();
  });

  test('연결된 등원 화면은 유치원 탭이 선택된 상태로 열린다', () => {
    renderAttendingState();

    expect(screen.getByRole('tab', { name: '유치원' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: '일기장' }).getAttribute('aria-selected')).toBe('false');
  });

  test('일기장 탭을 누르면 유치원 본문 대신 오늘의 일기 배너가 열린다', async () => {
    const user = userEvent.setup();
    renderAttendingState();

    await user.click(screen.getByRole('tab', { name: '일기장' }));

    expect(screen.getByRole('tab', { name: '일기장' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: /오늘 가나디의 일기를 써볼까요/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /오늘 가나디의 일기를 써볼까요/ }));

    expect(push).toHaveBeenCalledWith({
      pathname: '/kindergarten/diary/write',
      query: {
        date: formatDateKey(startOfDay(new Date())),
        schoolId: 'school-1',
      },
    });
  });

  test('달력과 목록은 선택한 달을 공유하며 오늘 알림장을 열면 배너가 사라진다', async () => {
    const user = userEvent.setup();
    renderAttendingState();
    expect(screen.getByRole('button', { name: '다음 달' }).hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: '이전 달' }));
    await user.click(screen.getByRole('button', { name: '목록' }));
    expect(screen.queryByText('산책했어요')).toBeNull();
    await user.click(screen.getByRole('button', { name: '다음 달' }));
    await user.click(screen.getByRole('button', { name: '알림장 전체 보기' }));
    expect(push).toHaveBeenCalledWith(
      expect.objectContaining({ query: { date: formatDateKey(new Date()), schoolId: 'school-1' } })
    );
    act(() => markNoticeRead(getNoticeReadKey('user-1', null, 'school-1'), formatDateKey(new Date())));
    expect(screen.queryByRole('button', { name: '보러 가기' })).toBeNull();
  });

  test('목록에서 같은 날의 재연결과 연결 해제 이력을 알림장과 함께 보여준다', async () => {
    const user = userEvent.setup();
    renderAttendingState();
    await user.click(screen.getByRole('button', { name: '목록' }));
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(3);
    expect(cards.map((card) => card.textContent?.includes(kindergarten.name))).toEqual([false, true, true]);
  });
  test('연결이 해제되면 달력과 목록에서 현재 유치원 대신 지난 알림장으로 이동한다', async () => {
    const user = userEvent.setup();
    render(
      <GuardianDiarySegmentProvider>
        <GuardianKindergartenDisconnectedState kindergarten={kindergarten} />
      </GuardianDiarySegmentProvider>
    );
    expect(screen.queryByRole('button', { name: '알림장 전체 보기' })).toBeNull();
    await user.click(screen.getByRole('button', { name: '목록' }));
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.queryByText('유치원 카드')).toBeNull();
    await user.click(screen.getByRole('button', { name: /지난 알림장 찾아보기/ }));
    expect(push).toHaveBeenCalledWith({ pathname: '/kindergarten/notice/list', query: {} });
  });

  test('등원 경과 배지를 그리지 않는다', () => {
    renderAttendingState();

    expect(screen.queryByText(/등원한 지/)).toBeNull();
  });
});
