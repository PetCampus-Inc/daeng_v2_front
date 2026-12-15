'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { DIARY_SEGMENT, type DiarySegment } from '@knockdog/ui';

import { DIARY_RECORD_EVENT, peekDiaryHomeReturn, saveDiaryHomeReturn } from '@shared/lib/diary-write/diaryRecord';

const DIARY_SEGMENT_KEY = 'guardian-diary-segment';

interface GuardianDiarySegmentContextValue {
  segment: DiarySegment;
  dogName?: string;
  petId?: string | null;
  schoolId?: string | null;
  logMonth?: Date;
  setLogMonth?: (date: Date) => void;
  isList?: boolean;
  setIsList?: (value: boolean) => void;
  selectSegment: (segment: DiarySegment) => void;
}

const GuardianDiarySegmentContext = createContext<GuardianDiarySegmentContextValue>({
  segment: DIARY_SEGMENT.kindergarten,
  selectSegment: () => {},
});

function resolveDefaultDiarySegment(isUnlinkedDog: boolean): DiarySegment {
  return isUnlinkedDog ? DIARY_SEGMENT.diary : DIARY_SEGMENT.kindergarten;
}

function readSavedDiarySegment(storageKey: string, fallback: DiarySegment): DiarySegment {
  if (typeof window === 'undefined') return fallback;
  const saved = window.sessionStorage.getItem(storageKey);
  return saved === DIARY_SEGMENT.diary || saved === DIARY_SEGMENT.kindergarten ? saved : fallback;
}

function isDiaryDateKey(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function hasPendingDiaryReturn(diaryReturnDate?: string | null) {
  if (typeof window === 'undefined') return isDiaryDateKey(diaryReturnDate);
  if (peekDiaryHomeReturn()) return true;
  return isDiaryDateKey(new URL(window.location.href).searchParams.get('diaryReturnDate'));
}

interface GuardianDiarySegmentProviderProps {
  dogName?: string;
  petId?: string | null;
  schoolId?: string | null;
  defaultSegment?: DiarySegment;
  diaryReturnDate?: string | null;
  children: ReactNode;
}

function GuardianDiarySegmentProvider({
  dogName,
  petId = null,
  schoolId = null,
  defaultSegment = DIARY_SEGMENT.kindergarten,
  diaryReturnDate,
  children,
}: GuardianDiarySegmentProviderProps) {
  const [logMonth, setLogMonth] = useState(() => new Date());
  const [isList, setIsList] = useState(false);

  const storageKey = `${DIARY_SEGMENT_KEY}:${petId ?? ''}`;
  const [segment, setSegment] = useState<DiarySegment>(() => readSavedDiarySegment(storageKey, defaultSegment));
  const [segmentSource, setSegmentSource] = useState({ storageKey, defaultSegment });
  if (segmentSource.storageKey !== storageKey || segmentSource.defaultSegment !== defaultSegment) {
    setSegmentSource({ storageKey, defaultSegment });
    if (!hasPendingDiaryReturn(diaryReturnDate)) setSegment(readSavedDiarySegment(storageKey, defaultSegment));
  }
  const selectSegment = useCallback(
    (next: DiarySegment) => {
      setSegment(next);
      window.sessionStorage.setItem(storageKey, next);
    },
    [storageKey]
  );

  useEffect(() => {
    const applyReturnDate = () => {
      const url = new URL(window.location.href);
      const dateKey = url.searchParams.get('diaryReturnDate');
      if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;

      url.searchParams.delete('diaryReturnDate');
      window.history.replaceState(window.history.state, '', url);
      selectSegment(DIARY_SEGMENT.diary);
      saveDiaryHomeReturn(dateKey);
    };

    applyReturnDate();
    window.addEventListener('popstate', applyReturnDate);
    return () => window.removeEventListener('popstate', applyReturnDate);
  }, [diaryReturnDate, selectSegment]);

  useEffect(() => {
    function openReturnedDiary() {
      if (peekDiaryHomeReturn()) selectSegment(DIARY_SEGMENT.diary);
    }
    const restoreNativeDiary = () => {
      const dateKey = peekDiaryHomeReturn();
      if (!dateKey) return;

      selectSegment(DIARY_SEGMENT.diary);
      saveDiaryHomeReturn(dateKey);
    };

    openReturnedDiary();
    window.addEventListener(DIARY_RECORD_EVENT, openReturnedDiary);
    window.addEventListener('knockdog:native-tab-focus', restoreNativeDiary);
    window.addEventListener('focus', openReturnedDiary);
    document.addEventListener('visibilitychange', openReturnedDiary);
    return () => {
      window.removeEventListener(DIARY_RECORD_EVENT, openReturnedDiary);
      window.removeEventListener('knockdog:native-tab-focus', restoreNativeDiary);
      window.removeEventListener('focus', openReturnedDiary);
      document.removeEventListener('visibilitychange', openReturnedDiary);
    };
  }, [selectSegment]);

  return (
    <GuardianDiarySegmentContext.Provider
      value={{ logMonth, setLogMonth, isList, setIsList, segment, dogName, petId, schoolId, selectSegment }}
    >
      {children}
    </GuardianDiarySegmentContext.Provider>
  );
}

function useGuardianDiarySegment() {
  return useContext(GuardianDiarySegmentContext);
}

export { GuardianDiarySegmentProvider, resolveDefaultDiarySegment, useGuardianDiarySegment };
