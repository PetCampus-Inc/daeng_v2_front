import { z } from 'zod';

import { api } from '@shared/api';

const TODAY_PATH = 'guardian/walk-missions/today';
const missionIdSchema = z.number().int().positive();
const dateSchema = z.union([
  z.string(),
  z.tuple([z.number().int(), z.number().int().min(1).max(12), z.number().int().min(1).max(31)])
    .transform(([year, month, day]) =>
      [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
    ),
]).pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));
const responseSchema = z.object({
  data: z.object({
    date: dateSchema,
    status: z.enum(['NOT_SELECTED', 'IN_PROGRESS', 'COMPLETED']),
    walkMissionId: missionIdSchema.nullish(),
    mission: z.object({ missionId: missionIdSchema, title: z.string(), description: z.string() }).nullish(),
    remainingRedraws: z.number().int().min(0).max(3),
    photoKey: z.string().nullish(),
    photoUrl: z.string().nullish(),
    remainingGenerations: z.number().int(),
    diaryBlockedReason: z.enum(['ALREADY_WRITTEN', 'LIMIT_REACHED']).nullish(),
    pets: z.array(z.object({ petId: missionIdSchema, hasDiaryToday: z.boolean() })),
  }),
});
const uploadSchema = z.object({ data: z.object({ photoKey: z.string().min(1), uploadUrl: z.string().url() }) });

interface WalkMissionPhotoParams {
  filename: string;
  contentType: 'image/jpeg' | 'image/png';
  size: number;
}

const toTodayWalkMission = (response: unknown) => responseSchema.parse(response).data;
const getTodayWalkMission = (signal?: AbortSignal) =>
  api.get(TODAY_PATH, { signal }).json().then(toTodayWalkMission);
const postWalkMissionDraw = (idempotencyKey: string) =>
  api.post(`${TODAY_PATH}/draws`, { headers: { 'Idempotency-Key': idempotencyKey } }).json().then(toTodayWalkMission);
const postWalkMissionConfirmation = (missionId: number) =>
  api.post(`${TODAY_PATH}/confirmation`, { json: { missionId } }).json().then(toTodayWalkMission);
const postWalkMissionPhotoUrl = (params: WalkMissionPhotoParams) =>
  api.post(`${TODAY_PATH}/photo-upload-url`, { json: params }).json().then((response) => uploadSchema.parse(response).data);
const postWalkMissionCompletion = (photoKey: string) =>
  api.post(`${TODAY_PATH}/completion`, { json: { photoKey } }).json().then(toTodayWalkMission);

export { getTodayWalkMission, postWalkMissionDraw, postWalkMissionConfirmation, postWalkMissionPhotoUrl, postWalkMissionCompletion };
