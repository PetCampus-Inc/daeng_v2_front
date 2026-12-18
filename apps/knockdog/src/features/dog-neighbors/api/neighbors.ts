import { z } from 'zod';

import { api } from '@shared/api';
import { parseArrayToDate } from '@shared/utils';

/**
 * 서버 시각은 글자나 `[연, 월, 일, 시, 분, 초, 나노초]` 숫자 묶음으로 온다. 숫자 묶음은 ISO 글자로 바꾼다.
 * parseArrayToDate는 7번째 값을 밀리초로 읽으므로 나노초는 빼고 넘긴다.
 */
const dateTimeSchema = z
  .union([z.string(), z.array(z.number())])
  .transform((value) => (typeof value === 'string' ? value : parseArrayToDate(value.slice(0, 6)).toISOString()));

const petSchema = z.object({
  name: z.string(),
  profileImage: z.string().nullish(),
  ageYears: z.number().nullable(),
});

const entrySchema = z.object({
  hasPet: z.boolean(),
  exposed: z.boolean(),
  representativePet: petSchema.nullable(),
  hasUnreadKnock: z.boolean(),
});

const bubbleSchema = z.object({ content: z.string(), expiresAt: dateTimeSchema });
const pinSchema = z.object({
  neighborId: z.number().int(),
  pet: petSchema,
  displayLat: z.number(),
  displayLng: z.number(),
  bubble: bubbleSchema.nullable(),
  knockCount: z.number().int(),
});

const neighborMapSchema = z.object({
  center: z.object({ lat: z.number(), lng: z.number() }),
  neighborhoodName: z.string().nullable(),
  neighborCount: z.number().int(),
  myPin: pinSchema,
  neighbors: z.array(pinSchema.extend({ knockedToday: z.boolean(), virtual: z.boolean().default(false) })),
});

const receivedSchema = z.object({
  todayCount: z.number().int(),
  items: z.array(
    z.object({
      neighborId: z.number().int().nullable(),
      petName: z.string().nullable(),
      petImage: z.string().nullable(),
      receivedAt: dateTimeSchema,
      privateNeighbor: z.boolean(),
      canReply: z.boolean(),
      repliedToday: z.boolean(),
    })
  ),
});

type Radius = 1 | 2 | 3;
type NeighborPin = z.infer<typeof pinSchema>;
type NeighborMap = z.infer<typeof neighborMapSchema>;
type NeighborPet = z.infer<typeof petSchema>;
type ReportTarget = 'PROFILE' | 'BUBBLE';
interface ReportBody {
  target: ReportTarget;
  reason: string;
  detail?: string;
}

const getNeighborEntry = async () =>
  z.object({ data: entrySchema }).parse(await api.get('neighbors/entry').json()).data;
const getNeighbors = async (radius: Radius) =>
  z.object({ data: neighborMapSchema }).parse(await api.get('neighbors', { searchParams: { radius } }).json()).data;
const getReceivedKnocks = async () =>
  z.object({ data: receivedSchema }).parse(await api.get('neighbors/knocks/received').json()).data;

const postNeighborExposure = async () => {
  await api.post('neighbors/exposure');
};
const deleteNeighborExposure = async () => {
  await api.delete('neighbors/exposure');
};
const postNeighborBubble = async (content: string) =>
  z.object({ data: bubbleSchema }).parse(await api.post('neighbors/bubble', { json: { content } }).json()).data;
const deleteNeighborBubble = async () => {
  await api.delete('neighbors/bubble');
};
const postNeighborKnock = async (id: number, reply: boolean) =>
  z
    .object({ data: z.object({ alreadySent: z.boolean() }) })
    .parse(await api.post(`neighbors/${id}/knock`, { json: { reply } }).json()).data;
const postNeighborBlock = async (id: number) => {
  await api.post(`neighbors/${id}/block`);
};
const postNeighborReport = async (id: number, json: ReportBody) => {
  await api.post(`neighbors/${id}/report`, { json });
};
const postKnocksRead = async () => {
  await api.post('neighbors/knocks/received/read');
};

const neighborKeys = {
  entry: (userId: unknown) => ['dog-neighbors', userId, 'entry'] as const,
  maps: (userId: unknown) => ['dog-neighbors', userId, 'map'] as const,
  map: (userId: unknown, radius: Radius) => [...neighborKeys.maps(userId), radius] as const,
  received: (userId: unknown) => ['dog-neighbors', userId, 'received'] as const,
};

export {
  getNeighborEntry,
  getNeighbors,
  getReceivedKnocks,
  postNeighborExposure,
  deleteNeighborExposure,
  postNeighborBubble,
  deleteNeighborBubble,
  postNeighborKnock,
  postNeighborBlock,
  postNeighborReport,
  postKnocksRead,
  neighborKeys,
};
export type { NeighborMap, NeighborPet, NeighborPin, Radius, ReportBody, ReportTarget };
