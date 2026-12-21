'use client';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '@shared/api';

const count = z.number().int().nonnegative();
const response = z.object({
  data: z.object({ thisMonthCount: count, lastMonthCount: count, streakDays: count, writtenToday: z.boolean() }),
});

export function useGuardianDiarySummaryQuery(petId?: string | null) {
  return useQuery({
    queryKey: ['guardianDiarySummary', petId],
    enabled: Boolean(petId),
    queryFn: async () =>
      response.parse(await api.get('guardian/pets/' + encodeURIComponent(petId!) + '/diaries/summary').json()).data,
  });
}
