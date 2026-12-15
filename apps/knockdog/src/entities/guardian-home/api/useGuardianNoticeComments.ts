'use client';

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '@shared/api';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';
import { parseApiDateTime } from '../model/guardianHome';
import { guardianHomeQueryKey } from './useGuardianHomeQuery';

const commentSchema = z.object({
  id: z.number(),
  authorType: z.enum(['GUARDIAN', 'OWNER']),
  authorName: z.string(),
  content: z.string(),
  createdAt: z.union([z.string(), z.array(z.number())]),
  deletable: z.boolean(),
});
const commentsSchema = z.object({ data: z.object({ comments: z.array(commentSchema), writable: z.boolean() }) });
type CommentDto = z.infer<typeof commentSchema>;
const toComment = (comment: CommentDto) => ({
  id: comment.id,
  isOwner: comment.authorType === 'OWNER',
  authorName: comment.authorName,
  content: comment.content,
  createdAt: parseApiDateTime(comment.createdAt),
  canDelete: comment.deletable,
});

const recordPath = (recordId: string) => 'guardian/school/records/' + encodeURIComponent(recordId);
const commentPath = (recordId: string) => recordPath(recordId) + '/comments';

interface NoticeParams {
  recordId: string;
  userId: string;
}
const commentKeys = {
  all: ['guardianNoticeComments'] as const,
  list: ({ userId, recordId }: NoticeParams) => [...commentKeys.all, userId, recordId] as const,
};
const getComments = async (recordId: string) => commentsSchema.parse(await api.get(commentPath(recordId)).json()).data;
const createCommentsQueryOptions = (params: NoticeParams) =>
  queryOptions({
    queryKey: commentKeys.list(params),
    queryFn: () => getComments(params.recordId),
    select: ({ comments, writable }) => ({ comments: comments.map(toComment), canWrite: writable }),
  });
const postComment = async (recordId: string, content: string) => {
  await api.post(commentPath(recordId), { json: { content } });
};
const deleteComment = async (recordId: string, id: number) => {
  await api.delete(commentPath(recordId) + '/' + id);
};

export const useGuardianNoticeComments = (params: NoticeParams) => {
  const client = useQueryClient();
  const query = useQuery(createCommentsQueryOptions(params));
  const refresh = async () => {
    const queryKey = commentKeys.list(params);
    await client.invalidateQueries({ queryKey });
    syncWebViewQuery.invalidate([...queryKey]);
  };
  const create = useMutation({
    mutationFn: (content: string) => postComment(params.recordId, content),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: number) => deleteComment(params.recordId, id), onSuccess: refresh });
  return { query, create, remove };
};

interface ReadParams extends NoticeParams {
  petId: string;
}
export const useReadGuardianNotice = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ recordId }: ReadParams) => {
      await api.put(recordPath(recordId) + '/read');
    },
    onSuccess: (_, { userId, petId }) => {
      const queryKey = guardianHomeQueryKey(userId, petId);
      void client.invalidateQueries({ queryKey });
      syncWebViewQuery.invalidate([queryKey[0], userId, petId]);
    },
  });
};
