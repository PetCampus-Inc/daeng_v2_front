// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { DIARY_SEGMENT, type DiarySegment } from '@knockdog/ui';

import { saveDiaryHomeReturn, takeDiaryHomeDate } from '@shared/lib/diary-write/diaryRecord';

import { GuardianDiarySegmentProvider, useGuardianDiarySegment } from './guardianDiarySegment';

const wrapper = ({ children }: { children: ReactNode }) => (
  <GuardianDiarySegmentProvider>{children}</GuardianDiarySegmentProvider>
);

describe('returning to the diary tab', () => {
  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('opens the diary on initial navigation and passes the selected date to the calendar', () => {
    window.history.replaceState(null, '', '/kindergarten?diaryReturnDate=2026-11-19&other=1');
    const { result } = renderHook(useGuardianDiarySegment, { wrapper });

    expect(result.current.segment).toBe('diary');
    expect(takeDiaryHomeDate()).toBe('2026-11-19');
    expect(window.location.search).toBe('?other=1');
  });

  it('opens the diary when the native bridge injects the return URL into a mounted tab', () => {
    window.history.replaceState(null, '', '/kindergarten');
    const { result } = renderHook(useGuardianDiarySegment, { wrapper });
    expect(result.current.segment).toBe('kindergarten');

    act(() => {
      window.history.replaceState(null, '', '/kindergarten?diaryReturnDate=2026-11-19');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(result.current.segment).toBe('diary');
    expect(takeDiaryHomeDate()).toBe('2026-11-19');
    expect(window.location.search).toBe('');
  });

  it('restores the diary date when a native pop refocuses the original tab without a return URL', () => {
    const { result } = renderHook(useGuardianDiarySegment, { wrapper });
    saveDiaryHomeReturn('2026-11-19', { notify: false });
    expect(result.current.segment).toBe('kindergarten');

    act(() => {
      window.dispatchEvent(new Event('knockdog:native-tab-focus'));
    });

    expect(result.current.segment).toBe('diary');
    expect(takeDiaryHomeDate()).toBe('2026-11-19');
  });

  it('keeps the diary tab selected after the return date is consumed and the home view remounts', () => {
    window.history.replaceState(null, '', '/kindergarten?diaryReturnDate=2026-11-19');
    const firstView = renderHook(useGuardianDiarySegment, { wrapper });
    expect(firstView.result.current.segment).toBe('diary');
    expect(takeDiaryHomeDate()).toBe('2026-11-19');
    firstView.unmount();

    const nextView = renderHook(useGuardianDiarySegment, { wrapper });
    expect(nextView.result.current.segment).toBe('diary');

    act(() => nextView.result.current.selectSegment('kindergarten'));
    nextView.unmount();
    expect(renderHook(useGuardianDiarySegment, { wrapper }).result.current.segment).toBe('kindergarten');
  });

  it('저장 키나 기본 세그먼트가 바뀌면 해당 저장값을 다시 읽는다', () => {
    window.sessionStorage.setItem('guardian-diary-segment:pet-a', DIARY_SEGMENT.diary);
    window.sessionStorage.setItem('guardian-diary-segment:pet-b', 'invalid');
    let petId = 'pet-a';
    let defaultSegment: DiarySegment = DIARY_SEGMENT.kindergarten;
    const keyed = ({ children }: { children: ReactNode }) => (
      <GuardianDiarySegmentProvider petId={petId} defaultSegment={defaultSegment}>
        {children}
      </GuardianDiarySegmentProvider>
    );
    const view = renderHook(useGuardianDiarySegment, { wrapper: keyed });
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.diary);

    petId = 'pet-b';
    defaultSegment = DIARY_SEGMENT.diary;
    view.rerender();
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.diary);

    defaultSegment = DIARY_SEGMENT.kindergarten;
    view.rerender();
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.kindergarten);
  });

  it('소비된 복귀 날짜가 남아 있으면 현재 반려견의 저장 탭을 복원한다', () => {
    window.sessionStorage.setItem('guardian-diary-segment:pet-b', DIARY_SEGMENT.kindergarten);
    window.history.replaceState(null, '', '/kindergarten?diaryReturnDate=2026-11-19');
    let petId = 'pet-a';
    const keyed = ({ children }: { children: ReactNode }) => (
      <GuardianDiarySegmentProvider petId={petId} diaryReturnDate='2026-11-19'>
        {children}
      </GuardianDiarySegmentProvider>
    );
    const view = renderHook(useGuardianDiarySegment, { wrapper: keyed });
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.diary);
    expect(takeDiaryHomeDate()).toBe('2026-11-19');

    petId = 'pet-b';
    view.rerender();
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.kindergarten);
  });

  it('아직 소비되지 않은 복귀는 반려견 저장 탭보다 우선한다', () => {
    window.sessionStorage.setItem('guardian-diary-segment:pet-b', DIARY_SEGMENT.kindergarten);
    window.history.replaceState(null, '', '/kindergarten?diaryReturnDate=2026-11-19');
    let petId = 'pet-a';
    const keyed = ({ children }: { children: ReactNode }) => (
      <GuardianDiarySegmentProvider petId={petId} diaryReturnDate='2026-11-19'>
        {children}
      </GuardianDiarySegmentProvider>
    );
    const view = renderHook(useGuardianDiarySegment, { wrapper: keyed });
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.diary);

    petId = 'pet-b';
    view.rerender();
    expect(view.result.current.segment).toBe(DIARY_SEGMENT.diary);
  });
});
