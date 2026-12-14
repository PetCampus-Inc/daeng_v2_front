import { DIARY_WALK_MISSION_SCHEMA, type DiaryWalkMission } from '@shared/lib/diary-write/diaryGenerateDraft';

const getStorageKey = (userId: string, diaryId: string) => `diary-walk-mission:${userId}:${diaryId}`;

const readDiaryWalkMission = (userId: string, diaryId: string) => {
  try {
    const saved = localStorage.getItem(getStorageKey(userId, diaryId));
    return saved ? DIARY_WALK_MISSION_SCHEMA.safeParse(JSON.parse(saved)).data : undefined;
  } catch {
    return undefined;
  }
};

const saveDiaryWalkMission = (userId: string, diaryId: string, mission: DiaryWalkMission) => {
  localStorage.setItem(getStorageKey(userId, diaryId), JSON.stringify(mission));
};

const removeDiaryWalkMission = (userId: string, diaryId: string) => {
  localStorage.removeItem(getStorageKey(userId, diaryId));
};

export { readDiaryWalkMission, saveDiaryWalkMission, removeDiaryWalkMission };
