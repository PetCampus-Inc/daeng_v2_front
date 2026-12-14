import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

import { useUserStore } from '@entities/user';

const MISSIONS = [
  ['산책하면서 하트 모양 찾기', '나뭇잎, 돌, 얼룩 무엇이든 좋아요'],
  ['안 가 본 골목 한 곳 걸어 보기', '처음 가 본 골목 풍경을 담아 보세요'],
  ['벤치에서 쉬면서 투샷 찍기', '강아지와 함께 사진을 찍어 보세요'],
  ['제일 오래 머문 냄새 스팟 찾기', '강아지가 멈춘 자리를 담아 보세요'],
  ['오늘 걸은 길 위에서 발 사진 찍기', '강아지의 발과 바닥을 담아 보세요'],
  ['강아지와 하늘을 한 장에 담기', '산책길 하늘을 배경으로 찍어 보세요'],
  ['털 색과 같은 색 사물 찾기', '같은 색 사물 옆에서 사진을 찍어 보세요'],
  ['강아지 그림자 찍기', '바닥에 비친 그림자를 담아 보세요'],
  ['산책길에서 제일 큰 나무 아래서 한 장', '나무와 강아지를 함께 담아 보세요'],
  ['산책 중 물 마시는 모습 찍기', '물 마시는 순간을 담아 보세요'],
  ['앞서 걷는 뒷모습 찍기', '강아지가 앞서 걸을 때 찍어 보세요'],
  ['풀이나 꽃 냄새 맡는 모습 찍기', '킁킁 냄새 맡는 얼굴을 담아 보세요'],
  ['산책 중 눈 마주친 순간 찍기', '카메라를 바라보는 순간을 담아 보세요'],
  ['산책 중 간식 주는 순간 찍기', '간식을 받는 모습을 담아 보세요'],
  ['동네 가게 간판 앞에서 한 장', '동네 간판과 강아지를 함께 담아 보세요'],
  ['신나게 뛰는 순간 찍기', '달리는 모습을 사진에 담아 보세요'],
  ['지금 계절이 보이는 장면 찍기', '낙엽, 꽃, 눈 같은 계절 풍경을 찾아 보세요'],
  ['강아지가 고른 쉬는 자리 찍기', '앉거나 엎드려 쉬는 모습을 담아 보세요'],
  ['하네스 채우고 나가기 직전 한 장', '현관 앞에서 산책 준비 모습을 찍어 보세요'],
  ['산책 다녀와서 잠든 모습 찍기', '편안하게 잠든 모습을 담아 보세요'],
] as const;
const MAX_REDRAWS = 3;
const DAY_MS = 86_400_000;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const CHANGE_EVENT = 'walk-mission-changed';
const missionIdSchema = z.number().int().min(0).max(MISSIONS.length - 1);
const dailyMissionSchema = z.object({
  day: z.number().int(),
  candidates: z.array(missionIdSchema).length(6).refine((ids) => new Set(ids).size === ids.length),
  redrawsLeft: z.number().int().min(0).max(MAX_REDRAWS),
  resultId: missionIdSchema.nullable(),
  confirmedId: missionIdSchema.nullable(),
  photoKey: z.string().min(1).nullable(),
});

const getDay = () => Math.floor((Date.now() + KOREA_OFFSET_MS) / DAY_MS);

const readMission = (snapshot: string) => {
  try {
    const [day, saved] = JSON.parse(snapshot);
    const result = dailyMissionSchema.safeParse(saved && JSON.parse(saved));
    return result.success && result.data.day === day ? result.data : null;
  } catch {
    return null;
  }
};

const createDailyMission = (day: number) => {
  const ids = MISSIONS.map((_, index) => index);
  const candidates = Array.from({ length: 6 }, () => ids.splice(Math.floor(Math.random() * ids.length), 1)).flat();
  return { day, candidates, redrawsLeft: MAX_REDRAWS, resultId: null, confirmedId: null, photoKey: null };
};

const useDailyWalkMission = () => {
  const userId = useUserStore((state) => state.user?.userId);
  const storageKey = userId ? `walk-mission:${userId}` : null;
  const getSnapshot = useCallback(() => {
    const day = getDay();
    try {
      return JSON.stringify([day, storageKey && localStorage.getItem(storageKey)]);
    } catch {
      return JSON.stringify([day, null]);
    }
  }, [storageKey]);
  const subscribe = useCallback((notify: () => void) => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, (getDay() + 1) * DAY_MS - KOREA_OFFSET_MS - Date.now());
      notify();
    };
    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener('appresume', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', refresh);
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener('appresume', refresh);
    };
  }, []);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => '[]');
  const day = getDay();
  const state = readMission(snapshot);

  const save = (next: z.infer<typeof dailyMissionSchema>) => {
    if (!storageKey) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      return true;
    } catch {
      return false;
    }
  };

  const draw = () => {
    if (getDay() !== day) return null;
    const current = readMission(getSnapshot()) ?? createDailyMission(day);
    const isRedraw = current.resultId !== null;
    if (current.confirmedId !== null || (isRedraw && current.redrawsLeft === 0)) return null;
    const slot = Math.floor(Math.random() * current.candidates.length);
    const resultId = current.candidates[slot];
    if (resultId === undefined) return null;
    return save({
      ...current,
      resultId,
      redrawsLeft: current.redrawsLeft - Number(isRedraw),
    }) ? slot : null;
  };

  const confirm = () => {
    const current = readMission(getSnapshot());
    if (getDay() !== day || !current || current.resultId == null || current.confirmedId != null) return false;
    return save({ ...current, confirmedId: current.resultId });
  };

  const certify = (photoKey: string) => {
    const current = readMission(getSnapshot());
    if (getDay() !== day || !current || current.confirmedId == null || current.photoKey) return false;
    return save({ ...current, photoKey });
  };

  return {
    day,
    redrawsLeft: state?.redrawsLeft ?? MAX_REDRAWS,
    result: state?.resultId == null ? null : MISSIONS[state.resultId],
    confirmed: state?.confirmedId == null ? null : MISSIONS[state.confirmedId],
    photoKey: state?.photoKey,
    draw,
    confirm,
    certify,
  };
};

export { useDailyWalkMission };
