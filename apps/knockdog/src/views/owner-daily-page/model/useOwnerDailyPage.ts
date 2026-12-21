import { useEffect, useMemo, useState } from 'react';

import type { OwnerDailyTab } from '@views/owner-daily-page/config/ownerDailyContent';
import {
  createDateFromDateKey,
  getNextKstMidnightDelay,
  getOwnerDailyDayKind,
} from '@views/owner-daily-page/lib/ownerDailyDate';
import { getDateWithPartChanged } from '@views/owner-daily-page/lib/ownerDailyDatePicker';
import { OWNER_DAILY_QUERY_KEY, parseOwnerDailyTabParam } from '@views/owner-daily-page/lib/ownerDailyUrlState';
import { useOwnerDailyUrlState } from '@views/owner-daily-page/model/useOwnerDailyUrlState';

import {
  useAttendanceCheckinoutCandidatesQuery,
  useAttendanceCheckinoutSummaryQuery,
  useAttendanceCheckinoutTodayQuery,
  type TodayAttendanceFilter,
} from '@entities/owner-attendance-checkinout';
import { useUserStore } from '@entities/user';

import { STORAGE_KEYS } from '@shared/constants/storage';
import {
  addDays,
  formatDateKey,
  getKstDateKey,
  isAfterDay,
  isBeforeDay,
  isSameDay,
  startOfDay,
} from '@shared/lib/calendar-date';
import { isDemoModeActive } from '@shared/lib/demo-mode';
import { safeLocalStorage } from '@shared/lib/storage';

const NOTICE_RETURN_TTL_MS = 60_000;

/** 지각 칩 등 시각에 따라 바뀌는 화면을 이 간격으로 다시 계산한다. */
const NOW_REFRESH_INTERVAL_MS = 10_000;

/**
 * 일과 화면의 날짜·탭 상태와 서버 조회를 한곳에서 관리한다.
 * 날짜·탭·필터·지각 토글·검색어는 주소 query가 유일한 기준이다(`useOwnerDailyUrlState`).
 * 뒤로가기로 돌아오거나 홈·알림이 새 query로 열면 그 주소 그대로 화면에 반영되고, 따로 리셋하지 않는다.
 * - 날짜: 주소에 `date`가 없으면 오늘이다. 오늘을 보는 중에 자정이 지나면 새 오늘로 따라간다.
 *   없는 날짜이거나 선택 가능 범위 밖이면 오늘로 본다.
 * - 탭: 주소에 `tab`이 없으면 오늘은 `등원처리`, 지난·미래 날짜는 `등원목록`이 기본이고 날짜를 바꾸면 기본 탭으로 돌아간다.
 *   둘러보기 중에는 등원처리를 건너뛰므로 오늘도 `등원목록`이 기본이다.
 * - 등원처리 탭의 검색어(`q`)와 `지각` 토글(`lateOnly`): 탭과 날짜를 오가도 유지된다.
 * - 등원목록 필터 칩(`todayFilter`): 칩을 바꾸면 서버 필터로 다시 조회하고, 날짜를 바꾸면 `전체`로 돌아간다.
 * - 등원 가능 시간 미설정: 현황 응답이 미설정이면(`isNotConfigured`) 날짜 이동을 막고 보던 날짜 화면에 `설정하기` 안내를 보여 준다.
 * - 조회 실패: 필수 조회 하나라도 실패하면 `isError`이고, `handleRetry`가 실패한 조회만 다시 요청한다.
 * - 홈 카드 진입: 주소에 `focusStatus`가 있으면 화면이 그려진 뒤 그 상태의 첫 원생 카드로 스크롤하고 주소에서 지운다.
 * - 조회: 현황(summary)은 항상, 등원 대상(candidates)은 오늘·미래, 등원목록(today)은 오늘·지난 날짜만 한다.
 *   전체 등록 원생 수는 오늘·미래 날짜에 구성원 목록의 전체 집계로 조회한다.
 */
const useOwnerDailyPage = () => {
  const userId = useUserStore((state) => state.user?.userId);
  const [now, setNow] = useState(() => new Date());
  const {
    dateParam,
    tab: tabParam,
    lateOnly,
    todayFilter,
    focusStatus,
    keyword,
    setKeyword,
    replaceUrlQuery,
  } = useOwnerDailyUrlState();

  const todayKey = getKstDateKey(now);
  const today = useMemo(() => createDateFromDateKey(todayKey), [todayKey]);
  const minDate = useMemo(() => startOfDay(new Date(today.getFullYear() - 1, 0, 1)), [today]);
  const maxDate = useMemo(() => getDateWithPartChanged(today, 'year', 1), [today]);
  const urlDate = dateParam && !isBeforeDay(dateParam, minDate) && !isAfterDay(dateParam, maxDate) ? dateParam : null;
  const selectedDate = urlDate ?? today;
  const selectedDateKey = formatDateKey(selectedDate);
  const dayKind = getOwnerDailyDayKind(selectedDate, today);
  const defaultTab: OwnerDailyTab = dayKind === 'today' && !isDemoModeActive() ? 'attendance-check' : 'attendance-list';
  const selectedTab: OwnerDailyTab = tabParam ?? defaultTab;

  const hasCandidates = dayKind !== 'past';
  const hasTodayList = dayKind !== 'future';
  const summaryQuery = useAttendanceCheckinoutSummaryQuery({ date: selectedDateKey, userId });
  const candidatesQuery = useAttendanceCheckinoutCandidatesQuery({
    date: selectedDateKey,
    userId,
    enabled: hasCandidates,
  });
  const todayListQuery = useAttendanceCheckinoutTodayQuery({
    date: selectedDateKey,
    filter: todayFilter,
    userId,
    enabled: hasTodayList,
  });

  const isNotConfigured = summaryQuery.data?.reservationSettingConfigured === false;
  const isPrevDayDisabled = isNotConfigured || !isAfterDay(selectedDate, minDate);
  const isNextDayDisabled = isNotConfigured || !isAfterDay(maxDate, selectedDate);

  // 날짜가 바뀐 직후에는 이전 날짜의 목록이 잠깐 남아 있으므로(placeholder) 불러오는 중으로 본다.
  const isCandidatesLoading = hasCandidates && (candidatesQuery.isLoading || candidatesQuery.isPlaceholderData);
  const isLoading = summaryQuery.isLoading || isCandidatesLoading || (hasTodayList && todayListQuery.isLoading);
  const isError =
    summaryQuery.isError || (hasCandidates && candidatesQuery.isError) || (hasTodayList && todayListQuery.isError);

  useEffect(() => {
    const syncTabFromLocation = () => {
      // 앱이 일과 WebView를 새로 만들면서 탭 쿼리를 놓쳐도 오늘 등원목록을 한 번 복원한다.
      const returnAt = safeLocalStorage.get(STORAGE_KEYS.OWNER_NOTICE_RETURN_AT);
      if (returnAt && window.__knockdogNativeTabFocused !== false) {
        safeLocalStorage.remove(STORAGE_KEYS.OWNER_NOTICE_RETURN_AT);
        const elapsed = Date.now() - Number(returnAt);
        if (elapsed >= 0 && elapsed < NOTICE_RETURN_TTL_MS) {
          replaceUrlQuery({
            [OWNER_DAILY_QUERY_KEY.date]: null,
            [OWNER_DAILY_QUERY_KEY.tab]: 'attendance-list',
            [OWNER_DAILY_QUERY_KEY.todayFilter]: null,
            [OWNER_DAILY_QUERY_KEY.keyword]: null,
            [OWNER_DAILY_QUERY_KEY.focusStatus]: null,
          });
          return;
        }
      }
      const locationTab = parseOwnerDailyTabParam(
        new URLSearchParams(window.location.search).get(OWNER_DAILY_QUERY_KEY.tab)
      );
      if (!locationTab || locationTab === tabParam) return;
      replaceUrlQuery({ [OWNER_DAILY_QUERY_KEY.tab]: locationTab });
    };

    // 앱이 탭 query를 문서 로드보다 먼저 넣으면 Next 주소와 window 주소가 어긋난다.
    const timer = window.setTimeout(syncTabFromLocation, 0);
    window.addEventListener('popstate', syncTabFromLocation);
    window.addEventListener('knockdog:native-tab-focus', syncTabFromLocation);
    window.addEventListener('knockdog:owner-daily-tab-sync', syncTabFromLocation);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('popstate', syncTabFromLocation);
      window.removeEventListener('knockdog:native-tab-focus', syncTabFromLocation);
      window.removeEventListener('knockdog:owner-daily-tab-sync', syncTabFromLocation);
    };
  }, [replaceUrlQuery, tabParam]);

  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    const interval = window.setInterval(refreshNow, NOW_REFRESH_INTERVAL_MS);
    const midnightTimeout = window.setTimeout(refreshNow, getNextKstMidnightDelay());

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(midnightTimeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [todayKey]);

  /** 실패한 필수 조회만 다시 요청한다. */
  const handleRetry = () => {
    if (summaryQuery.isError) summaryQuery.refetch();
    if (hasCandidates && candidatesQuery.isError) candidatesQuery.refetch();
    if (hasTodayList && todayListQuery.isError) todayListQuery.refetch();
  };

  /** 날짜를 바꾸고 탭·필터를 그 날짜의 기본값으로 되돌린다. 오늘로 돌아오면 주소에서 날짜를 지워 자정 롤오버를 따라가게 한다. */
  const handleDateSelect = (date: Date) => {
    if (isNotConfigured) return;

    replaceUrlQuery({
      [OWNER_DAILY_QUERY_KEY.date]: isSameDay(date, today) ? null : formatDateKey(date),
      [OWNER_DAILY_QUERY_KEY.tab]: null,
      [OWNER_DAILY_QUERY_KEY.todayFilter]: null,
    });
  };

  /** `지각` 토글을 바꾼다. 꺼지면 주소에서 지운다. */
  const setLateOnly = (nextLateOnly: boolean) => {
    replaceUrlQuery({ [OWNER_DAILY_QUERY_KEY.lateOnly]: nextLateOnly ? 'true' : null });
  };

  /** 등원목록 필터 칩을 바꾼다. `전체`(undefined)는 주소에서 지운다. */
  const setTodayFilter = (nextFilter: TodayAttendanceFilter | undefined) => {
    replaceUrlQuery({ [OWNER_DAILY_QUERY_KEY.todayFilter]: nextFilter ?? null });
  };

  /** 선택한 탭을 주소에 기록한다. */
  const handleTabChange = (tab: OwnerDailyTab) => {
    replaceUrlQuery({ [OWNER_DAILY_QUERY_KEY.tab]: tab });
  };

  /** 홈에서 받은 `focusStatus`를 주소에서 지운다. 스크롤을 한 번만 하고, 이후 목록이 다시 그려져도 되풀이하지 않게 한다. */
  const clearFocusStatus = () => {
    replaceUrlQuery({ [OWNER_DAILY_QUERY_KEY.focusStatus]: null });
  };

  const candidates = hasCandidates && !candidatesQuery.isPlaceholderData ? candidatesQuery.data?.items : undefined;
  // 오늘·미래 날짜에 예약한 원생이 하나도 없다. 조회 중이거나 실패하면 candidates가 없어 false다.
  const isNoReservation = candidates?.length === 0;

  return {
    now,
    today,
    selectedDate,
    selectedDateKey,
    dayKind,
    selectedTab,
    minDate,
    maxDate,
    isPrevDayDisabled,
    isNextDayDisabled,
    summary: summaryQuery.data,
    candidates,
    isNoReservation,
    isNotConfigured,
    todayList: hasTodayList ? todayListQuery.data : undefined,
    isLoading,
    isError,
    keyword,
    lateOnly,
    todayFilter,
    focusStatus,
    setKeyword,
    setLateOnly,
    setTodayFilter,
    handleRetry,
    handleDateSelect,
    handlePrevDayClick: () => handleDateSelect(addDays(selectedDate, -1)),
    handleNextDayClick: () => handleDateSelect(addDays(selectedDate, 1)),
    handleTodayClick: () => handleDateSelect(today),
    handleTabChange,
    clearFocusStatus,
  };
};

export { useOwnerDailyPage };
