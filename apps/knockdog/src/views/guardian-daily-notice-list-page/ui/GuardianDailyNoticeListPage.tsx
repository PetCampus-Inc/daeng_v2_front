'use client';

import { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useGuardianSchoolConnectionSchoolsQuery, useGuardianSchoolConnectionsQuery } from '@entities/guardian-home';
import { useUserStore } from '@entities/user';
import { useGuardianSelectedPet } from '@views/guardian-kindergarten-page/model/useGuardianSelectedPet';
import { GuardianNoticeMonth } from '@views/guardian-kindergarten-page/ui/GuardianNoticeMonth';
import { pushGuardianDailyNoticeDetail } from '@views/guardian-kindergarten-page/lib/pushGuardianDailyNoticeDetail';
import { Header } from '@widgets/Header';
import { route } from '@shared/constants/route';
import { useStackNavigation, useTabNavigation, useNativeBackHandler } from '@shared/lib/bridge';
import { startOfDay } from '@shared/lib/calendar-date';
import { SafeArea } from '@shared/ui/safe-area';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { getNoticeMonths, sortNoticeSchools } from '../model/noticeSchools';
import { GuardianDailyNoticeListMonthEmpty } from './GuardianDailyNoticeListMonthEmpty';
import { NoticeSchoolSelector } from './NoticeSchoolSelector';

function startOfMonth(date: Date) {
  return startOfDay(new Date(date.getFullYear(), date.getMonth(), 1));
}

function parseMonthQuery(value: string | null) {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [yearPart, monthPart] = value.split('-');
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null;
  return startOfMonth(new Date(year, month - 1, 1));
}

export const GuardianDailyNoticeListPage = () => {
  const searchParams = useSearchParams();
  const { navigateToTab } = useTabNavigation();
  const { push, back } = useStackNavigation();
  const { selectedPetId, isPetsReady, isPetsError, refetchPets } = useGuardianSelectedPet();
  const userId = useUserStore((state) => state.user?.userId);
  const params = { userId, petId: selectedPetId, enabled: Boolean(userId && selectedPetId) };
  const schoolsQuery = useGuardianSchoolConnectionSchoolsQuery(params);
  const historyQuery = useGuardianSchoolConnectionsQuery(params);
  const schoolIdFromQuery = searchParams.get('schoolId')?.trim() || null;
  const noticeReturnDate = searchParams.get('date')?.trim() || null;
  const isFromNoticeDetail = searchParams.get('from') === 'notice' && Boolean(noticeReturnDate);
  const [selectedId, setSelectedId] = useState(schoolIdFromQuery);
  const [requestedMonth, setRequestedMonth] = useState(() => parseMonthQuery(searchParams.get('month')));
  const [isList, setIsList] = useState(true);
  const history = historyQuery.data ?? [];
  const schools = sortNoticeSchools(schoolsQuery.data?.length ? schoolsQuery.data : history);
  const selected = schools.find((item) => item.schoolId === selectedId) ?? schools[0];

  const handleBack = useCallback(() => {
    if (isFromNoticeDetail && noticeReturnDate) {
      void (async () => {
        const wentBack = await back();
        if (wentBack) return;
        // reset 등으로 스택이 없으면 같은 날짜 상세로 재진입
        push({
          pathname: route.kindergarten.notice.root,
          query: {
            date: noticeReturnDate,
            ...(schoolIdFromQuery ? { schoolId: schoolIdFromQuery } : {}),
          },
        });
      })();
      return;
    }
    void navigateToTab('/kindergarten');
  }, [back, isFromNoticeDetail, navigateToTab, noticeReturnDate, push, schoolIdFromQuery]);

  useNativeBackHandler(handleBack);

  const handleSchoolSelect = (id: string) => {
    setSelectedId(id);
    setRequestedMonth(null);
  };
  const handleRetry = () => {
    if (isPetsError) void refetchPets();
    if (schoolsQuery.isError) void schoolsQuery.refetch();
    if (historyQuery.isError) void historyQuery.refetch();
  };
  const hasError = isPetsError || schoolsQuery.isError || historyQuery.isError;
  const isLoading = !isPetsReady || Boolean(selectedPetId && (schoolsQuery.isPending || historyQuery.isPending));
  const renderHistory = () => {
    if (hasError)
      return (
        <button type='button' className='m-auto' onClick={handleRetry}>
          지난 알림장 다시 불러오기
        </button>
      );
    if (isLoading) return <DelayedLoadingSpinner isLoading layout='content' />;
    if (!selected || !selectedPetId)
      return <p className='body2-regular text-text-secondary m-auto'>연결했던 유치원이 없어요.</p>;
    const { available, initial } = getNoticeMonths(selected, history, new Date());
    const month = available.find((item) => item.getTime() === requestedMonth?.getTime()) ?? initial;
    const handleMonthChange = (next: Date) => {
      const index = available.indexOf(month) + (next > month ? 1 : -1);
      const target = available[index];
      if (target) setRequestedMonth(target);
    };
    return (
      <div
        key={selected.schoolId}
        className='web:pb-(--bottom-bar-height) flex min-h-0 flex-1 flex-col overflow-y-auto'
      >
        <NoticeSchoolSelector schools={schools} selected={selected} onSelect={handleSchoolSelect} />
        <GuardianNoticeMonth
          kindergarten={{ id: selected.schoolId, name: selected.name }}
          connections={history}
          historyView={{
            petId: selectedPetId,
            month,
            minMonth: available[0]!,
            maxMonth: available[available.length - 1]!,
            isList,
            onListChange: setIsList,
            onMonthChange: handleMonthChange,
            emptyList: <GuardianDailyNoticeListMonthEmpty />,
          }}
          onOpen={(date) =>
            pushGuardianDailyNoticeDetail(push, date, { schoolId: selected.schoolId, petId: selectedPetId })
          }
        />
      </div>
    );
  };
  return (
    <SafeArea className='bg-bg-0 flex h-dvh flex-col' edges={['top', 'bottom']}>
      <Header className='shrink-0'>
        <Header.LeftSection>
          <Header.BackButton onClick={handleBack} />
        </Header.LeftSection>
        <Header.Title>지난 알림장 보기</Header.Title>
      </Header>
      {renderHistory()}
    </SafeArea>
  );
};
