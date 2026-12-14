'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserStore } from '@entities/user';
import { ApiError } from '@shared/api';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';

import { getTodayWalkMission, postWalkMissionConfirmation, postWalkMissionDraw } from '../api/walkMission';

const DAY_MS = 86_400_000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const getKstDate = () => new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
const walkMissionKeys = {
  all: ['todayWalkMission'] as const,
  today: (userId: string | undefined, date: string) => [...walkMissionKeys.all, userId ?? '', date] as const,
};

const createWalkMissionQueryOptions = (userId: string | undefined, date: string) => ({
  queryKey: walkMissionKeys.today(userId, date),
  queryFn: ({ signal }: { signal: AbortSignal }) => getTodayWalkMission(signal),
});

const useDailyWalkMission = (enabled = true) => {
  const userId = useUserStore((state) => state.user?.userId);
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getKstDate);
  const drawAttempt = useRef<{ scope: string; key: string } | null>(null);
  const options = createWalkMissionQueryOptions(userId, date);
  const query = useQuery({ ...options, enabled: Boolean(userId) && enabled });

  useEffect(() => {
    if (!userId || !enabled) return;
    let timer: number;
    const refreshDate = () => {
      window.clearTimeout(timer);
      setDate(getKstDate());
      timer = window.setTimeout(refreshDate, DAY_MS - ((Date.now() + KST_OFFSET_MS) % DAY_MS));
    };
    const refreshOnResume = () => {
      refreshDate();
      void queryClient.invalidateQueries({ queryKey: walkMissionKeys.today(userId, getKstDate()) });
    };
    refreshDate();
    window.addEventListener('appresume', refreshOnResume);
    window.addEventListener('focus', refreshDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('appresume', refreshOnResume);
      window.removeEventListener('focus', refreshDate);
    };
  }, [enabled, queryClient, userId]);

  const applyState = async (state: Awaited<ReturnType<typeof getTodayWalkMission>>) => {
    const key = walkMissionKeys.today(userId, state.date);
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData(key, state);
    syncWebViewQuery.invalidate(key);
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: options.queryKey });

  const scope = `${userId}:${date}`;
  const storageKey = `walk-mission-draw:${scope}`;
  const getPendingDrawKey = () => {
    try {
      const key = typeof window === 'undefined' ? null : sessionStorage.getItem(storageKey);
      if (key) return key;
    } catch {
      // The in-memory key still covers retries in this view.
    }
    return drawAttempt.current?.scope === scope ? drawAttempt.current.key : null;
  };

  const draw = async () => {
    if (!userId || getKstDate() !== date) throw new Error('Walk mission date changed');
    const key = getPendingDrawKey() ?? crypto.randomUUID();
    drawAttempt.current = { scope, key };
    const setStoredKey = (value: string | null) => {
      try {
        if (value) sessionStorage.setItem(storageKey, value);
        else if (sessionStorage.getItem(storageKey) === key) sessionStorage.removeItem(storageKey);
      } catch {
        // Session storage is optional.
      }
    };
    const clearAttempt = () => {
      if (drawAttempt.current?.key === key) drawAttempt.current = null;
      setStoredKey(null);
    };
    setStoredKey(key);
    try {
      const state = await postWalkMissionDraw(key);
      clearAttempt();
      await applyState(state);
    } catch (error) {
      if (error instanceof ApiError && (
        (error.status >= 400 && error.status < 500 && error.status !== 408)
        || String(error.code) === 'WALK_MISSION-503-1'
      )) {
        clearAttempt();
        void refresh();
      }
      throw error;
    }
  };

  const confirm = async () => {
    const state = query.data;
    if (!state?.mission || state.status !== 'NOT_SELECTED' || state.date !== getKstDate()) {
      throw new Error('Walk mission cannot be confirmed');
    }
    try {
      await applyState(await postWalkMissionConfirmation(state.mission.missionId));
    } catch (error) {
      void refresh();
      throw error;
    }
  };

  return { ...query, date, hasPendingDraw: Boolean(getPendingDrawKey()), draw, confirm, applyState, refresh };
};

export { getKstDate, useDailyWalkMission, walkMissionKeys };
